import test from 'node:test';
import assert from 'node:assert/strict';
import postDesignReview from '../scripts/post-design-review.mjs';

test('posts inline findings once for the same PR commit', async () => {
  const report = { diagnostics: [
    { check: 'Figma strict design', message: 'fixed color', path: 'test/fixtures/button-node.json', line: 3 },
    { check: 'library build', message: 'warning', path: null, line: null },
  ] };
  const reviews = [];
  const listReviews = () => {};
  const listFiles = () => {};
  const github = {
    rest: { pulls: {
      listReviews,
      listFiles,
      createReview: async (review) => { reviews.push(review); },
    } },
    paginate: async (method) => method === listReviews
      ? reviews.map(({ body }) => ({ body }))
      : [{ filename: 'test/fixtures/button-node.json', patch: '@@ -1,0 +1,3 @@\n+one\n+two\n+three' }],
  };
  const context = {
    repo: { owner: 'sprout-woof', repo: 'design-system' },
    issue: { number: 4 },
    payload: { pull_request: { head: { sha: 'test-sha' } } },
  };

  await postDesignReview({ github, context, report });
  await postDesignReview({ github, context, report });

  assert.equal(reviews.length, 1);
  assert.match(reviews[0].body, /library build.*warning/);
  assert.deepEqual(reviews[0].comments, [{
    path: 'test/fixtures/button-node.json', line: 3, side: 'RIGHT',
    body: '**CI · Figma strict design**\n\nfixed color',
  }]);
});
