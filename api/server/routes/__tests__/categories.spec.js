/** Loads the real route and the real resolver; only the app's own singletons are stood in for. */
const express = require('express');
const request = require('supertest');

const defaults = [
  { label: 'com_ui_misc', value: 'misc' },
  { label: 'com_ui_write', value: 'write' },
];
let mockConfig = {};

jest.mock('~/models', () => ({ getCategories: jest.fn(async () => defaults) }));
jest.mock('~/server/middleware', () => ({
  requireJwtAuth: (req, _res, next) => {
    req.user = { id: 'user-1', role: 'USER' };
    next();
  },
  configMiddleware: (req, _res, next) => {
    req.config = mockConfig;
    next();
  },
}));

const categories = require('../categories');

const app = express();
app.use('/api/categories', categories);

describe('GET /api/categories', () => {
  it('serves the built-in list when none is configured', async () => {
    mockConfig = { config: {} };
    const res = await request(app).get('/api/categories');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(defaults);
  });

  it('serves the configured company list in order', async () => {
    const configured = [
      { value: 'general', label: 'General' },
      { value: 'bim', label: 'BIM & Revit' },
    ];
    mockConfig = { config: { categories: configured } };
    const res = await request(app).get('/api/categories');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(configured);
  });
});
