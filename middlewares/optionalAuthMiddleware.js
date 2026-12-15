
const jwt = require('jsonwebtoken')

const optionalAuthMiddleware = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization

        // Allow guests to browse jobs
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return next()
        }

        const token = authHeader.split(' ')[1]

        const decodedToken = jwt.verify(
            token,
            process.env.JWT_SECRET
        )

        req.user = decodedToken

        next()

    } catch (error) {
        return res.status(401).json({
            message: 'Invalid or expired token'
        })
    }
}

module.exports = optionalAuthMiddleware
