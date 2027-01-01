import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { assertChatIsOn, chatIsOn, mayReceivePatientInfo } from './approved';
import { complete } from './llm.client';

const GOOGLE = 'https://aiplatform.googleapis.com/v1/projects/p/locations/global/endpoints/openapi';
const ZAI = 'https://api.z.ai/api/paas/v4';
const NAMES = ['AI_APPROVED_HOSTS', 'AI_BASE_URL', 'AI_TEST_WITH_MADE_UP_PATIENTS', 'GLM_KEY', 'NODE_ENV'];
const before = Object.fromEntries(NAMES.map((n) => [n, process.env[n]]));
const realFetch = globalThis.fetch;
const set = (values: Record<string, string>) => NAMES.forEach((n) => (values[n] === undefined ? delete process.env[n] : (process.env[n] = values[n])));
afterEach(() => {
    NAMES.forEach((n) => (before[n] === undefined ? delete process.env[n] : (process.env[n] = before[n])));
    globalThis.fetch = realFetch;
});

test('nobody is approved by default', () => {
    set({ GLM_KEY: 'k' });
    assert.equal(chatIsOn(), false);
    assert.equal(mayReceivePatientInfo(GOOGLE), false);
    assert.throws(assertChatIsOn, /switched off/);
});

test('only the exact approved host, over https', () => {
    set({ AI_APPROVED_HOSTS: ' AIplatform.googleapis.com , other.example ' });
    assert.equal(mayReceivePatientInfo(GOOGLE), true);
    for (const url of [
        GOOGLE.replace('https', 'http'),
        'https://aiplatform.googleapis.com.evil.example/v1',
        'https://evil.example/aiplatform.googleapis.com',
        'https://aiplatform.googleapis.com@evil.example/v1',
        'not a url',
    ]) assert.equal(mayReceivePatientInfo(url), false, url);
});

test('Z.ai stays refused even when somebody approves it', () => {
    set({ AI_APPROVED_HOSTS: 'api.z.ai,z.ai,open.bigmodel.cn' });
    assert.equal(mayReceivePatientInfo(ZAI), false);
    assert.equal(mayReceivePatientInfo('https://open.bigmodel.cn/api'), false);
});

test('the made-up patients setting does nothing in production', () => {
    set({ AI_TEST_WITH_MADE_UP_PATIENTS: 'true', NODE_ENV: 'development' });
    assert.equal(mayReceivePatientInfo(ZAI), true);
    set({ AI_TEST_WITH_MADE_UP_PATIENTS: 'true', NODE_ENV: 'production' });
    assert.equal(mayReceivePatientInfo(ZAI), false);
});

test('nothing is sent to a company that is not approved', async () => {
    set({ GLM_KEY: 'k' });
    let calls = 0;
    globalThis.fetch = (async () => { calls++; return new Response('{}'); }) as typeof fetch;
    await assert.rejects(complete({ model: 'm', messages: [{ role: 'user', content: 'my son cannot hear' }] }), /switched off/);
    assert.equal(calls, 0);
});
