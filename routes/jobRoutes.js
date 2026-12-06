const express = require('express')
const jobController=require('../controllers/jobController')
const authMiddleware = require('../middlewares/authMiddleware')
const verifiedRecruiterMiddleware = require('../middlewares/verifiedRecruiterMiddleware')


const router=express.Router()

//CREATE JOB - accessible only to authenticated and verified recruiters
router.post('/',authMiddleware,verifiedRecruiterMiddleware,jobController.createJobController)

// Get all publicly available jobs
router.get('/',jobController.getAllJobsController)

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


module.exports=router



