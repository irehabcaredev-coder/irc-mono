import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { heroSvg, SCENES, sceneFor } from './blog.images';

test('every scene draws a valid picture of the right size', async () => {
    for (const scene of SCENES) {
        const svg = heroSvg('test-post', scene);
        assert.match(svg, /^<svg[\s\S]*<\/svg>$/);
        const meta = await sharp(Buffer.from(svg)).resize(1600, 900).webp().metadata();
        assert.equal(meta.width, 1600, scene);
        assert.equal(meta.height, 900, scene);
    }
});

test('the picture is repeatable for a slug and different between slugs', () => {
    assert.equal(heroSvg('same-slug', 'hearing'), heroSvg('same-slug', 'hearing'));
    assert.notEqual(heroSvg('slug-one', 'hearing'), heroSvg('slug-two', 'hearing'));
});

test('pictures carry no text and no burgundy (reserved by DESIGN.md)', () => {
    for (const scene of SCENES) {
        const svg = heroSvg('x', scene);
        assert.ok(!/<text/i.test(svg), scene);
        assert.ok(!/8A0A2D/i.test(svg), scene);
    }
});

test('a scene is picked from the topic words', () => {
    assert.equal(sceneFor('Tinnitus: ringing in the ears'), 'hearing');
    assert.equal(sceneFor('Dizziness and vertigo'), 'balance');
    assert.equal(sceneFor('Stuttering in children'), 'children');
    assert.equal(sceneFor('Speech after a stroke'), 'speech');
    assert.equal(sceneFor('Choosing a specialist'), 'general');
});
