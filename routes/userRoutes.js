const express=require('express')
const userController=require('../controllers/userController')
const authMiddleware=require('../middlewares/authMiddleware')
const roleMiddleware=require('../middlewares/roleMiddleware')
const verifiedRecruiterMiddleware=require('../middlewares/verifiedRecruiterMiddleware')
const upload=require('../middlewares/multerMiddleware')
const resumeUpload=require('../middlewares/resumeUploadMiddleware')


const router=express.Router()

router.post('/register',userController.registerController)
router.post('/login',userController.loginController)
router.post('/google-login',userController.googleLoginController)
router.post('/google-register', userController.googleRegisterController)

// Authentication test
router.get('/test-auth', 
    authMiddleware,      //verify jwt token & attach user detaills to req.user
    (req, res) => {
    res.status(200).json({
        message: 'Authentication successful',
        user: req.user
    })
})

// Recruiter authorization test
// Checks authentication and ensures the logged-in user has the recruiter role
router.get('/test-recruiter', 
    authMiddleware, 
    roleMiddleware('recruiter'), // Allow access only if the user's role is recruiter
     (req, res) => {             // Execute this callback only if both middlewares allow access
    res.status(200).json({message: 'Recruiter access granted'})
    }
)

// Test route to allow access only to verified recruiters (ie., to check whether a recruiter account is verified)
router.get('/test-verified-recruiter',
    authMiddleware,                
    verifiedRecruiterMiddleware,   // check whether the logged-in recruiter is verified
    (req,res)=>{
        res.status(200).json({message:'Verified recruiter access granted'})
    }
)

router.get('/profile',authMiddleware,userController.getMyProfileController)
router.put('/profile',authMiddleware,userController.updateMyProfileController)

router.put('/profile/image',authMiddleware,upload.single('profileImage'),userController.uploadProfileImageController)
router.put('/profile/resume',authMiddleware,resumeUpload.single('resume'),userController.uploadResumeController)

router.put('/company/logo',authMiddleware,roleMiddleware('recruiter'),upload.single('companyLogo'),userController.uploadCompanyLogoController)

// Change password - all authenticated users
router.put('/change-password',authMiddleware,userController.changePasswordController)

module.exports=router