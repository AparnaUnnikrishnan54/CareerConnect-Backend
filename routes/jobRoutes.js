const express = require('express')
const jobController=require('../controllers/jobController')
const authMiddleware = require('../middlewares/authMiddleware')
const verifiedRecruiterMiddleware = require('../middlewares/verifiedRecruiterMiddleware')
const jobSeekerMiddleware=require('../middlewares/jobSeekerMiddleware')
const optionalAuthMiddleware = require('../middlewares/optionalAuthMiddleware')

const router=express.Router()

// Generate job description using AI - verified recruiters only
router.post(
    '/generate-description',
    authMiddleware,
    verifiedRecruiterMiddleware,
    jobController.generateJobDescriptionController
)

//CREATE JOB - accessible only to authenticated and verified recruiters
router.post('/',authMiddleware,verifiedRecruiterMiddleware,jobController.createJobController)

// Get all publicly available jobs
router.get('/', optionalAuthMiddleware, jobController.getAllJobsController)

//get jobs posted by the logged-in recruiter
router.get('/myjobs',authMiddleware,jobController.getMyJobsController)

//get single job by recruiter
router.get('/myjobs/:id',authMiddleware,verifiedRecruiterMiddleware,jobController.getMySingleJobController)

// Get single public job
router.get('/:id',jobController.getSingleJobController)

// Update job - only authenticated and verified recruiters
router.patch('/:id',authMiddleware,verifiedRecruiterMiddleware,jobController.updateJobController)

// Close a job - only the owning verified recruiter
router.delete('/:id',authMiddleware,verifiedRecruiterMiddleware,jobController.deleteJobController)


// Get personalized job match for a particular job for the logged-in job seeker
router.get('/:id/match',authMiddleware,jobSeekerMiddleware,jobController.getJobMatchController)

module.exports=router



