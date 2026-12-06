const express=require('express')
const adminController=require('../controllers/adminController')
const authMiddleware=require('../middlewares/authMiddleware')
const roleMiddleware=require('../middlewares/roleMiddleware')

const router=express.Router()
//get all recruiters
router.get('/recruiters',authMiddleware,roleMiddleware('admin'),adminController.getAllRecruitersController)
//get pending recruiters
router.get('/pending-recruiters',authMiddleware,roleMiddleware('admin'),adminController.getPendingRecruitersControllers)
//verify recruiter
router.patch('/recruiters/:id/verify',authMiddleware,roleMiddleware('admin'),adminController.verifyRecruiterController)
//reject recruiter
router.patch('/recruiters/:id/reject',authMiddleware,roleMiddleware('admin'),adminController.rejectRecruiterController)

//suspend recruiter
router.patch('/recruiters/:id/suspend',authMiddleware,roleMiddleware('admin'),adminController.suspendRecruiterController)
//reactivate recruiter acc
router.patch('/recruiters/:id/reactivate',authMiddleware,roleMiddleware('admin'),adminController.reactivateRecruiterController)



//get all job seekers
router.get('/users',authMiddleware,roleMiddleware('admin'),adminController.getAllUsersController)
//suspend 
router.patch('/users/:id/suspend',authMiddleware,roleMiddleware('admin'),adminController.suspendUserController)
//reactivate
router.patch('/users/:id/reactivate',authMiddleware,roleMiddleware('admin'),adminController.reactivateUserController)


// MANAGE JOBS

// Get all jobs
router.get('/jobs',authMiddleware,roleMiddleware('admin'),adminController.getAllJobsController)

// Get single job details
router.get('/jobs/:id',authMiddleware,roleMiddleware('admin'),adminController.getAdminJobByIdController)

// Remove a job
router.patch('/jobs/:id/remove',authMiddleware,roleMiddleware('admin'),adminController.removeJobController)


// ADMIN DASHBOARD
router.get(
    '/dashboard',
    authMiddleware,
    roleMiddleware('admin'),
    adminController.getAdminDashboardController
)


module.exports=router