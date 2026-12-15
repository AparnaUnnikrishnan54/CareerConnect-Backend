
const jobSeekerMiddleware = (req, res, next) => {
    // Only job seekers can access this feature
    if (req.user.role !== 'jobSeeker') {
        return res.status(403).json({
            message: 'Access denied. Only job seekers can access job matching.'
        })
    }

    next()
}

module.exports = jobSeekerMiddleware
