const express = require('express')
const router = express.Router()

const applicationController = require('../controllers/applicationController')
const authMiddleware = require('../middlewares/authMiddleware')
const roleMiddleware = require('../middlewares/roleMiddleware')
const verifiedRecruiterMiddleware=require('../middlewares/verifiedRecruiterMiddleware')

router.post('/:jobId/apply',authMiddleware,roleMiddleware('jobSeeker'),applicationController.applyForJobController)
router.get('/my-applications',authMiddleware,applicationController.getMyApplicationsController)
router.get('/:id',authMiddleware,applicationController.getSingleApplicationController)
router.patch('/:id/withdraw',authMiddleware,applicationController.withdrawApplicationController)


router.get('/job/:jobId/applicants',authMiddleware,verifiedRecruiterMiddleware,applicationController.getJobApplicantsController)
router.get('/:id/resume',authMiddleware,verifiedRecruiterMiddleware,applicationController.downloadApplicationResumeController)
router.patch('/:id/status',authMiddleware,verifiedRecruiterMiddleware,applicationController.updateApplicationStatusController)

module.exports = router