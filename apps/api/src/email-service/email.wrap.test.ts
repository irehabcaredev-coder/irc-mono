import test from 'node:test';
import assert from 'node:assert/strict';
import { wrapEmail } from './email.service';

test('an email keeps its message and gets the logo and a footer', () => {
    process.env.FRONTEND_URL = 'https://test.example.com/';
    const html = wrapEmail('<p>Your code is <b>123456</b></p>');
    assert.match(html, /Your code is <b>123456<\/b>/);
    assert.match(html, /src="https:\/\/test\.example\.com\/brand\/email-logo\.png"/);
    assert.match(html, /alt="iRehabCare"/);
    assert.match(html, /hello@irehabcare\.com/);
});

test('without a web address the name is written out instead of a picture', () => {
    process.env.FRONTEND_URL = '';
    const html = wrapEmail('<p>Hi</p>');
    assert.doesNotMatch(html, /<img/);
    assert.match(html, /iRehab/);
    process.env.FRONTEND_URL = 'javascript:alert(1)';
    assert.doesNotMatch(wrapEmail('<p>Hi</p>'), /javascript:/);
});
