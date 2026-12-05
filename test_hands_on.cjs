const assert = require('node:assert/strict');
global.window = {};
require('./hands-on.js');
const {calculate, initial, ols, polynomial, impurity, configs} = window.HandsOn;
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
const fit = ols([[0,1],[1,3],[2,5],[3,7]]);
close(fit.slope, 2);
close(fit.intercept, 1);
close(fit.rss, 0);
const quadratic = polynomial([[-2,9],[-1,2],[0,1],[1,6],[2,17]], 2);
close(quadratic(.5), 2.75);
close(impurity([0,0,1,1]), .5);
close(impurity([0,0,1,1], 'entropy'), Math.log(2));
close(impurity([1,1,1,1], 'entropy'), 0);
close(impurity([], 'gini'), 0);
const positive = calculate(1, initial(1)).metrics;
close(positive[0][1], 585);
close(positive[1][1], 90);
const negative = calculate(1, {...initial(1), condition: 'negative'}).metrics;
close(negative[0][1], 9415);
close(negative[1][1], 10);
for (let module = 1; module <= 9; module += 1) {
  const config = configs[module - 1];
  for (const value of [config.min, config.value, config.max]) {
    const result = calculate(module, {...initial(module), value});
    assert.ok(!/NaN|Infinity|undefined/.test(result.body), `T${module} plot`);
    assert.ok(result.metrics.length >= 3);
    for (const [, metric] of result.metrics) if (typeof metric === 'number') assert.ok(Number.isFinite(metric));
  }
}
console.log('Nine experiments: OLS, polynomial QR, impurity, Bayes counts and endpoint domains passed');
