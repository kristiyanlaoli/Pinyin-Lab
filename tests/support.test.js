'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {profile} = require('../public/support.js');

test('support links accept the public profile for the configured service',()=>{
  assert.equal(profile('kofi','  https://ko-fi.com/name123  '),'https://ko-fi.com/name123');
  assert.equal(profile('trakteer','https://trakteer.id/test.name/tip'),'https://trakteer.id/test.name/tip');
  assert.equal(profile('trakteer','https://www.trakteer.id/test_name/'),'https://www.trakteer.id/test_name/');
  assert.equal(profile('trakteer','https://ko-fi.com/name'),'');
  assert.equal(profile('kofi','https://trakteer.id/name'),'');
});

test('donations never point to placeholders, platform home pages or unrelated sites',()=>{
  for(const value of [undefined,null,'',' ',42,'https://ko-fi.com','https://ko-fi.com/',
    'https://ko-fi.com/login','http://ko-fi.com/someone','javascript:void(0)',
    'https://ko-fi.com@other.test/test','https://ko-fi.com.other.test/user',
    'https://ko-fi.com/user?redirect=example','https://ko-fi.com/../admin',
    'https://ko-fi.com/foo/tip','https://ko-fi.com/%2e%2e','https://ko-fi.com/..',
    'https://999.999.99.999/profile','https://ko-fi.com/name#section']){
    assert.equal(profile('kofi',value),'');
  }
  assert.equal(profile('other','https://ko-fi.com/user'),'');
});
