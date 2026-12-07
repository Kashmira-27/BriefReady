const express = require('express');
const { analyzeRequest, getHistory, getHistoryItem, deleteHistoryItem } = require('../controllers/analysisController');
const router = express.Router();
router.post('/analyze', analyzeRequest);
router.get('/history', getHistory);
router.get('/history/:id', getHistoryItem);
router.delete('/history/:id', deleteHistoryItem);
module.exports = router;
