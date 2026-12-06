const express=require('express')
const authMiddleware=require('../middlewares/authMiddleware')
const interviewController=require('../controllers/interviewController')
const verifiedRecruiterMiddleware=require('../middlewares/verifiedRecruiterMiddleware')

const router=express.Router()

router.post('/:applicationId/schedule',authMiddleware,verifiedRecruiterMiddleware,interviewController.scheduleInterviewController)
router.get('/scheduled-interviews',authMiddleware,verifiedRecruiterMiddleware,interviewController.getRecruiterInterviewsController)

router.get('/my-interviews',authMiddleware,interviewController.getJobSeekerInterviewsController)

router.patch('/:id/reschedule',authMiddleware,verifiedRecruiterMiddleware,interviewController.rescheduleInterviewController)
router.patch('/:id/cancel',authMiddleware,verifiedRecruiterMiddleware,interviewController.cancelInterviewController)
router.patch('/:id/complete',authMiddleware,verifiedRecruiterMiddleware,interviewController.completeInterviewController)

router.patch('/:id/respond',authMiddleware,interviewController.respondToInterviewController)
module.exports=router