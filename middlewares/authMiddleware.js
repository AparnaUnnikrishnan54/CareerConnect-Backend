const jwt=require('jsonwebtoken')

const authMiddleware=(req,res,next)=>{
    try {
        const authHeader=req.headers.authorization
        if(!authHeader||!authHeader.startsWith('Bearer ')){
            return res.status(401).json({message:'Token missing. Please login.'})
        }
        const token=authHeader.split(' ')[1]
        const decodedToken=jwt.verify(token,process.env.JWT_SECRET)
        // store decoded information in request ,ie, req.user contains the decoded payload, including userId and role.
        req.user=decodedToken
        next()
    } catch (error) {
        return res.status(401).json({message:'Invalid or expired token'})
    }
}

module.exports=authMiddleware

// "user": {
//         "userId": "6b07d1878e699aca461cb3ad",
//         "role": "jobSeeker",
//         "iat": 1795675175,
//         "exp": 1795761575
//     }