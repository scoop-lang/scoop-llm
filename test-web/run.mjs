import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { crc32 } from "node:zlib";
import run from "../target/wasm32-unknown-wasmgc/release/scoop.tests/llmfetch/llmfetch.web/app.mjs";

const cancelled = Promise.withResolvers();
let attempts = 0;
const usage = { prompt_tokens: 5, completion_tokens: 2, total_tokens: 7 };
const event = (choices, extra = {}) =>
    "data: " + JSON.stringify({ id: "stream-1", choices, ...extra }) + "\n\n";
const first = event([{ index: 0, delta: { role: "assistant", content: "你" } }]);

// Build independent AWS EventStream frames with Node's CRC implementation.
function frame(type, data) {
    const headers = Buffer.concat([
        [":message-type", "event"], [":event-type", type], [":content-type", "application/json"],
    ].flatMap(([name, value]) => [
        Buffer.from([name.length]), Buffer.from(name), Buffer.from([7, 0, value.length]), Buffer.from(value),
    ]));
    const payload = Buffer.from(JSON.stringify(data));
    const bytes = Buffer.alloc(16 + headers.length + payload.length);
    bytes.writeUInt32BE(bytes.length, 0);
    bytes.writeUInt32BE(headers.length, 4);
    bytes.writeUInt32BE(crc32(bytes.subarray(0, 8)), 8);
    headers.copy(bytes, 12);
    payload.copy(bytes, 12 + headers.length);
    bytes.writeUInt32BE(crc32(bytes.subarray(0, -4)), bytes.length - 4);
    return bytes;
}

// Use a real HTTP server so a buffered response or a missing abort causes the test to fail.
const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const bytes = Buffer.concat(chunks);
    assert.equal(request.method, "POST");
    response.setHeader("Content-Type", "application/json");
    if (request.url === "/v1/files") {
        assert.equal(request.headers["api-key"], "test");
        assert.match(request.headers["content-type"], /^multipart\/form-data;.*boundary=/);
        assert.ok(bytes.includes('filename="data.bin"'));
        assert.ok(bytes.includes(Buffer.from([0, 255, 42])));
        response.end(JSON.stringify({ id: "file-1", object: "file" }));
        return;
    }
    const body = JSON.parse(bytes);
    if (request.url === "/v1/chat") {
        assert.equal(request.headers.authorization, undefined);
        assert.equal(body.model, "ndjson");
        assert.equal(body.stream, true);
        response.setHeader("Content-Type", "application/x-ndjson");
        const record = (content, done) => ({ model: body.model, message: { role: "assistant", content }, done });
        response.write(JSON.stringify(record("你", false)) + "\r\n");
        response.end(JSON.stringify({ ...record("好", true), done_reason: "stop", prompt_eval_count: 5, eval_count: 2 }));
        return;
    }
    if (request.url === "/v1/model/binary/converse-stream") {
        assert.equal(request.headers.authorization, "Bearer test");
        assert.equal(body.messages[0].content[0].text, "问候");
        response.setHeader("Content-Type", "application/vnd.amazon.eventstream");
        response.write(frame("messageStart", { role: "assistant" }));
        response.write(frame("contentBlockDelta", { contentBlockIndex: 0, delta: { text: "你好" } }));
        response.write(frame("contentBlockStop", { contentBlockIndex: 0 }));
        response.write(frame("messageStop", { stopReason: "end_turn" }));
        response.end(frame("metadata", { usage: { inputTokens: 5, outputTokens: 2, totalTokens: 7 } }));
        return;
    }
    assert.equal(request.url, "/v1/chat/completions");
    assert.equal(body.messages[0].content, "问候");
    if (body.model === "retry") {
        attempts++;
        assert.equal(request.headers.authorization, "Bearer test-" + attempts);
        response.setHeader("X-Request-Id", "req-" + attempts);
        if (attempts === 1) {
            response.writeHead(429, { "Retry-After": "0" });
            response.end(JSON.stringify({ error: { code: "rate_limit_exceeded", message: "retry" } }));
        } else {
            const message = { role: "assistant", content: "你好" };
            response.end(JSON.stringify({ id: "plain", choices: [{ index: 0, message, finish_reason: "stop" }], usage }));
        }
        return;
    }
    if (body.model === "stream") {
        assert.equal(request.headers.authorization, "Bearer test-3");
        assert.equal(body.stream, true);
        response.setHeader("Content-Type", "text/event-stream");
        const data = Buffer.from(first);
        const split = data.indexOf("你") + 1;
        response.write(data.subarray(0, split));
        response.write(data.subarray(split));
        response.write(event([{ index: 0, delta: { content: "好" }, finish_reason: "stop" }]));
        response.end(event([], { usage }) + "data: [DONE]\n\n");
        return;
    }
    assert.equal(request.headers["api-key"], "test");
    switch (body.model) {
        case "cancel":
            response.once("close", cancelled.resolve);
            response.writeHead(200, { "Content-Type": "text/event-stream" });
            response.write(first);
            break;
        case "redirect":
            response.writeHead(307, { Location: "/unexpected" }).end();
            break;
        case "stall":
            break;
        case "idle":
            response.write("{");
            break;
        default:
            assert.fail(body.model);
    }
});

server.listen(0, "127.0.0.1");
await once(server, "listening");
const timeout = setTimeout(() => { throw new Error("Fetch consumer hung"); }, 30000);
try {
    const base = "http://127.0.0.1:" + server.address().port + "/v1";
    let output = "";
    const handle = await run({
        argv: ["llmfetch", base],
        write(fd, bytes) {
            if (fd === 1) output += Buffer.from(bytes).toString();
            else process.stderr.write(Buffer.from(bytes));
        },
    });
    assert.equal(await handle.done, 0);
    await cancelled.promise;
    assert.equal(attempts, 2);
    assert.equal(output.trim(), "LLM Fetch passed");
    console.log(output.trim());
} finally {
    clearTimeout(timeout);
    server.close();
    server.closeAllConnections();
}
