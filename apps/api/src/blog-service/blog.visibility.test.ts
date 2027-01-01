import test from 'node:test';
import assert from 'node:assert/strict';
import { isPublic, publicWhere, publicSelect } from './blog.visibility';

const now = new Date('2026-12-24T10:00:00Z');
const past = new Date('2026-12-23T10:00:00Z');
const future = new Date('2026-12-25T10:00:00Z');

test('only approved posts whose time has come are public', () => {
    assert.equal(isPublic({ status: 'PUBLISHED', publishedAt: past }, now), true);
    assert.equal(isPublic({ status: 'SCHEDULED', publishedAt: past }, now), true);
    assert.equal(isPublic({ status: 'SCHEDULED', publishedAt: future }, now), false); // not yet
    assert.equal(isPublic({ status: 'PUBLISHED', publishedAt: null }, now), false);
});

test('drafts, posts waiting for a price check, reviews and archived posts are never public', () => {
    for (const status of ['DRAFT', 'NEEDS_VERIFICATION', 'IN_REVIEW', 'ARCHIVED']) {
        assert.equal(isPublic({ status, publishedAt: past }, now), false, status);
    }
});

test('the database filter says the same thing as the in-memory check', () => {
    const where = publicWhere(now) as any;
    assert.deepEqual(where.status.in, ['SCHEDULED', 'PUBLISHED']);
    assert.equal(where.publishedAt.lte, now);
});

test('the public field list never includes claims, notes or run details', () => {
    const fields = Object.keys(publicSelect);
    for (const secret of ['claims', 'revisions', 'status', 'runId', 'topicId', 'scheduledFor', 'id']) assert.ok(!fields.includes(secret), secret);
});

test('the reviewer\'s email never leaves the public API', () => {
    assert.equal('reviewedBy' in publicSelect, false);
});
