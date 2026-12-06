const userModel=require('../models/userModel')

const verifiedRecruiterMiddleware = async (req, res, next) =>{
    try {
        //get userid from decoded jwt
        const userId=req.user.userId
        //fetch current recruiter details from mongodb
        const recruiter=await userModel.findById(userId)
        //check whether the account still exists
        if(!recruiter){
            return res.status(404).json({message: 'User not found'})
        }
        //ensure the account is a recruiter
        if(recruiter.role!=='recruiter'){
            return res.status(400).json({message: 'Access denied. Recruiter account required.'})
        }
        //check current verification status
        if(recruiter.recruiterStatus!=='verified'){
            return res.status(403).json({message:`Access denied. Recruiter account is ${recruiter.recruiterStatus}.`})
        }
        //allow access
        next()
    } catch (error) {
        res.status(500).json({
            message: 'Failed to verify recruiter access',
            error: error.message
        })
    }
}

module.exports=verifiedRecruiterMiddleware