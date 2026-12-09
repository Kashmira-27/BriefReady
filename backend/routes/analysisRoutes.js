const express = require('express');
const { analyzeRequest } = require('../controllers/analysisController');
const router = express.Router();
router.post('/analyze', analyzeRequest);
module.exports = router;
