const express = require('express')
const router = express.Router()

const applicationController = require('../controllers/applicationController')
const authMiddleware = require('../middlewares/authMiddleware')
const roleMiddleware = require('../middlewares/roleMiddleware')
const verifiedRecruiterMiddleware=require('../middlewares/verifiedRecruiterMiddleware')
const aiScreeningController=require('../controllers/aiScreeningController')
const aiInterviewPrepController = require('../controllers/aiInterviewPrepController')


router.post('/:jobId/apply',authMiddleware,roleMiddleware('jobSeeker'),applicationController.applyForJobController)
router.get('/my-applications',authMiddleware,applicationController.getMyApplicationsController)
router.get('/:id',authMiddleware,applicationController.getSingleApplicationController)
router.patch('/:id/withdraw',authMiddleware,applicationController.withdrawApplicationController)


router.get('/job/:jobId/applicants',authMiddleware,verifiedRecruiterMiddleware,applicationController.getJobApplicantsController)
router.get('/:id/resume',authMiddleware,verifiedRecruiterMiddleware,applicationController.downloadApplicationResumeController)

//AI Resume Screening route
router.post('/:id/ai-analysis',authMiddleware,verifiedRecruiterMiddleware,aiScreeningController.analyzeApplicantResumeController)
//AI Interview Preparation route
router.post('/:jobId/interview-preparation',authMiddleware,roleMiddleware('jobSeeker'),aiInterviewPrepController.generateInterviewPrepController)

router.patch('/:id/status',authMiddleware,verifiedRecruiterMiddleware,applicationController.updateApplicationStatusController)

module.exports = router

