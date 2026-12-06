const express = require('express')
const savedJobController = require('../controllers/savedJobController')
const authMiddleware = require('../middlewares/authMiddleware')

const router = express.Router()

// Save a job
router.post('/:jobId/save',authMiddleware,savedJobController.saveJobController)
router.get('/my-saved-jobs',authMiddleware,savedJobController.getMySavedJobsController)
router.delete('/:jobId',authMiddleware,savedJobController.removeSavedJobController)


module.exports = router
