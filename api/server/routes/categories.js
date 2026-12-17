const express = require('express');
const router = express.Router();
const { resolveCategories } = require('@librechat/api');
const { requireJwtAuth, configMiddleware } = require('~/server/middleware');
const { getCategories } = require('~/models');

router.get('/', requireJwtAuth, configMiddleware, async (req, res) => {
  try {
    const defaults = await getCategories();
    res.status(200).send(resolveCategories(defaults, req.config?.config?.categories));
  } catch (error) {
    res.status(500).send({ message: 'Failed to retrieve categories', error: error.message });
  }
});

module.exports = router;
