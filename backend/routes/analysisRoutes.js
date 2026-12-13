const express = require('express');
const { analyzeRequest, mergeRequest } = require('../controllers/analysisController');
const router = express.Router();
router.post('/analyze', analyzeRequest);
router.post('/merge', mergeRequest);
module.exports = router;
