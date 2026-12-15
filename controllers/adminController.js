const userModel=require('../models/userModel')
const mongoose=require('mongoose')
const jobModel=require('../models/jobModel')
const createNotification=require('../utils/createNotification')
const applicationModel=require('../models/applicationModel')
// Admin recruiter Moderation
//----------------------------
//GET PENDING RECRUITERS
exports.getPendingRecruitersControllers=async(req,res)=>{
    try {
        //find the recruiters awaiting verification
        const recruiters=await userModel.find({
            role:'recruiter',
            recruiterStatus:'pending'
        }).select('-password')
        res.status(200).json({
            message: 'Pending recruiters fetched successfully',
            recruiters
        })
    } catch (error) {
        res.status(500).json({
            message: 'Failed to fetch pending recruiters',
            error: error.message
        })
    }
}

// VERIFY RECRUITER
exports.verifyRecruiterController = async (req, res) =>{
    try {
        const {id}=req.params
        //validate mongodb id
        if(!mongoose.Types.ObjectId.isValid(id)){
            return res.status(400).json({message: 'Invalid recruiter ID'})
        }
        //find the recruiter
        const recruiter=await userModel.findById(id)
        if(!recruiter){
            return res.status(404).json({message: 'Recruiter not found'})
        }
        //ensure the target is a recruiter
        if(recruiter.role !== 'recruiter'){
            return res.status(400).json({message: 'This user is not a recruiter'})
        }
        //ensure only pending recruiters can be verified
        if(recruiter.recruiterStatus !== 'pending'){
            return res.status(400).json({message:`Recruiter is already ${recruiter.recruiterStatus}`})
        }
        //update status to verified
        recruiter.recruiterStatus='verified'
        await recruiter.save()

        // Notify recruiter about successful verification
        await createNotification(
    recruiter._id,
    'Congratulations! 🎉 Your recruiter account has been successfully verified by the admin. You can now start posting jobs on CareerConnect.',
    'recruiter'
)

        res.status(200).json({
            message: 'Recruiter verified successfully',
            recruiter:{
                _id:recruiter._id,
                username:recruiter.username,
                email:recruiter.email,
                companyName: recruiter.companyName,
                recruiterStatus: recruiter.recruiterStatus
            }
        })
    } catch (error) {
        res.status(500).json({
            message: 'Failed to verify recruiter',
            error: error.message
        })
    }
}

// REJECT RECRUITER
exports.rejectRecruiterController = async (req, res) =>{
    try {
        const {id}=req.params
        //validate mongodb id
        if(!mongoose.Types.ObjectId.isValid(id)){
            return res.status(400).json({message: 'Invalid recruiter ID'})
        }
        //find the recruiter
        const recruiter=await userModel.findById(id)
        if(!recruiter){
            return res.status(404).json({message: 'Recruiter not found'})
        }
        //ensure the target is a recruiter
        if(recruiter.role !== 'recruiter'){
            return res.status(400).json({message: 'This user is not a recruiter'})
        }
        //ensure only pending recruiters can be rejected
        if(recruiter.recruiterStatus !== 'pending'){
            return res.status(400).json({message:`Recruiter is already ${recruiter.recruiterStatus}`})
        }
        //update status to rejected
        recruiter.recruiterStatus='rejected'
        await recruiter.save()

        // Notify recruiter about verification rejection
        await createNotification(
            recruiter._id,
            'Your recruiter verification request has been rejected.',
            'recruiter',
            recruiter._id
        )

        res.status(200).json({
            message: 'Recruiter rejected successfully',
            recruiter:{
                _id:recruiter._id,
                username:recruiter.username,
                email:recruiter.email,
                companyName: recruiter.companyName,
                recruiterStatus: recruiter.recruiterStatus
            }
        })
    } catch (error) {
        res.status(500).json({
            message: 'Failed to reject recruiter',
            error: error.message
        })
    }
}


// Admin Job Moderation
//-----------------------
// GET ALL JOBS
exports.getAllJobsController = async (req, res) => {
    try {
        const { status } = req.query

        // Initially, fetch all jobs
        const query = {}

        // Filter published jobs
        if (status === 'published') {
            query.moderationStatus = 'published'
            query.isActive = true
        }

        // Filter removed jobs
        if (status === 'removed') {
            query.$or = [
                { moderationStatus: 'rejected' },
                { isActive: false }
            ]
        }

        const jobs = await jobModel.find(query)
            .populate('postedBy', 'username email companyName')
            .sort({ createdAt: -1 })

        res.status(200).json({
            message: 'Jobs fetched successfully',
            jobs
        })

    } catch (error) {
        console.error('Get all jobs error:', error.message)

        res.status(500).json({
            message: 'Failed to fetch jobs',
            error: error.message
        })
    }
}

// GET SINGLE JOB FOR ADMIN
exports.getAdminJobByIdController = async (req, res) => {
    try {
        const { id } = req.params

        const job = await jobModel.findById(id)
            .populate('postedBy', 'username email companyName')

        if (!job) {
            return res.status(404).json({
                message: 'Job not found'
            })
        }

        res.status(200).json({
            message: 'Job details fetched successfully',
            job
        })

    } catch (error) {
        console.error('Get job details error:', error.message)

        res.status(500).json({
            message: 'Failed to fetch job details',
            error: error.message
        })
    }
}

// REMOVE JOB
exports.removeJobController = async (req, res) => {
    try {
        const { id } = req.params

        const job = await jobModel.findById(id)

        if (!job) {
            return res.status(404).json({
                message: 'Job not found'
            })
        }

        if (job.moderationStatus === 'rejected' || job.isActive === false) {
            return res.status(400).json({
                message: 'Job has already been removed'
            })
        }

        // Update job status
        job.moderationStatus = 'rejected'
        job.isActive = false

        await job.save()

        // Notify the recruiter
        await createNotification(
            job.postedBy,
            `Your job posting "${job.title}" has been removed by the admin.`,
            'job',
            job._id
        )

        res.status(200).json({
            message: 'Job removed successfully',
            job
        })

    } catch (error) {
        console.error('Remove job error:', error.message)

        res.status(500).json({
            message: 'Failed to remove job',
            error: error.message
        })
    }
}





// GET ALL RECRUITERS (WITH OPTIONAL STATUS FILTER)
exports.getAllRecruitersController = async (req, res) => {
    try {
        const {status} =req.query
        //base quey:only recruiters
        const query={role:'recruiter'}
        //apply status filter when provided
        if(status&&status!=='all'){
            const allowedStatuses = [
                'pending',
                'verified',
                'rejected',
                'suspended'
            ]
            if(!allowedStatuses.includes(status)){
                return res.status(400).josn({message: 'Invalid recruiter status'})
            }
            query.recruiterStatus=status
        }

        const recruiters=await userModel.find(query).select('-password').sort({ createdAt: -1 })
        res.status(200).json({
            message: 'Recruiters fetched successfully',
            recruiters
        })
    } catch (error) {
        res.status(500).json({
            message: 'Failed to fetch recruiters',
            error: error.message
        })
    }
}

// /admin/recruiters	                All recruiters
// /admin/recruiters?status=pending	    Pending recruiters
// /admin/recruiters?status=verified	Verified recruiters
// /admin/recruiters?status=rejected	Rejected recruiters
// /admin/recruiters?status=suspended	Suspended recruiters


//suspend recruiter
exports.suspendRecruiterController = async (req, res) => {
    try {
        const {id}=req.params
        if(!mongoose.Types.ObjectId.isValid(id)){
            return res.status(400).json({message:'Invalid recruiter ID'})
        }
        const recruiter=await userModel.findById(id)
        if (!recruiter || recruiter.role !== 'recruiter') {
            return res.status(404).json({
                message: 'Recruiter not found'
            })
        }

        if (recruiter.recruiterStatus !== 'verified') {
            return res.status(400).json({
                message: 'Only verified recruiters can be suspended'
            })
        }
        recruiter.recruiterStatus = 'suspended'
        await recruiter.save()

        await createNotification(
            recruiter._id,
            'Your recruiter account has been suspended by the administrator.',
            'recruiter',
            recruiter._id
        )

        res.status(200).json({
            message: 'Recruiter suspended successfully',
            recruiter
        })
    } catch (error) {
        res.status(500).json({
            message: 'Failed to suspend recruiter',
            error: error.message
        })
    }
}


//Reactivate recruiter
exports.reactivateRecruiterController = async (req, res) => {
    try {
        const { id } = req.params

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: 'Invalid recruiter ID'
            })
        }

        const recruiter = await userModel.findById(id)

        if (!recruiter || recruiter.role !== 'recruiter') {
            return res.status(404).json({
                message: 'Recruiter not found'
            })
        }

        if (recruiter.recruiterStatus !== 'suspended') {
            return res.status(400).json({
                message: 'Only suspended recruiters can be reactivated'
            })
        }

        recruiter.recruiterStatus = 'verified'
        await recruiter.save()

        await createNotification(
            recruiter._id,
            'Your recruiter account has been reactivated.',
            'recruiter',
            recruiter._id
        )

        res.status(200).json({
            message: 'Recruiter reactivated successfully',
            recruiter
        })

    } catch (error) {
        res.status(500).json({
            message: 'Failed to reactivate recruiter',
            error: error.message
        })
    }
}


//get all registered job seekers
exports.getAllUsersController = async (req, res) =>{
    try {
        const { status } = req.query

        // Fetch only job seekers
        const query = {
            role: 'jobSeeker'
        }

        // Apply account status filter if provided
        if (status && status !== 'all') {

            const allowedStatuses = ['active', 'suspended']

            if (!allowedStatuses.includes(status)) {
                return res.status(400).json({
                    message: 'Invalid account status'
                })
            }

            query.accountStatus = status
        }

        const users = await userModel.find(query)
            .select('-password')
            .sort({ createdAt: -1 })

        // Treat older accounts without accountStatus as active
        const formattedUsers = users.map(user => ({
            ...user.toObject(),
            accountStatus: user.accountStatus || 'active'
        }))

        res.status(200).json({
            message: 'Users fetched successfully',
            users: formattedUsers
        })

    } catch (error) {
         console.error('Get all users error:', error.message)

        res.status(500).json({
            message: 'Failed to fetch users',
            error: error.message
        })
    }
}

// Suspend a job seeker account
exports.suspendUserController = async (req, res) => {
    try {
        const { id } = req.params

        const user = await userModel.findOne({
            _id: id,
            role: 'jobSeeker'
        })

        if (!user) {
            return res.status(404).json({
                message: 'User not found'
            })
        }

        if (user.accountStatus === 'suspended') {
            return res.status(400).json({
                message: 'User is already suspended'
            })
        }

        user.accountStatus = 'suspended'
        await user.save()

        res.status(200).json({
            message: 'User suspended successfully',
            user: {
                id: user._id,
                username: user.username,
                accountStatus: user.accountStatus
            }
        })

    } catch (error) {
        console.error('Suspend user error:', error.message)

        res.status(500).json({
            message: 'Failed to suspend user',
            error: error.message
        })
    }
}

// Reactivate a job seeker account
exports.reactivateUserController = async (req, res) => {
    try {
        const { id } = req.params

        const user = await userModel.findOne({
            _id: id,
            role: 'jobSeeker'
        })

        if (!user) {
            return res.status(404).json({
                message: 'User not found'
            })
        }

        if (user.accountStatus !== 'suspended') {
            return res.status(400).json({
                message: 'User is already active'
            })
        }

        user.accountStatus = 'active'
        await user.save()

        res.status(200).json({
            message: 'User reactivated successfully',
            user: {
                id: user._id,
                username: user.username,
                accountStatus: user.accountStatus
            }
        })

    } catch (error) {
        console.error('Reactivate user error:', error.message)

        res.status(500).json({
            message: 'Failed to reactivate user',
            error: error.message
        })
    }
}




// ADMIN DASHBOARD
exports.getAdminDashboardController = async (req, res) => {
    try {
        // 1. Set the date range: last 30 days
        const today = new Date()
        today.setUTCHours(0, 0, 0, 0)

        const startDate = new Date(today)
        startDate.setUTCDate(startDate.getUTCDate() - 29)

        // 2. Fetch daily user registration counts
        const userStats = await userModel.aggregate([
            {
                $match: {
                    role: { $in: ['jobSeeker', 'recruiter'] },
                    createdAt: { $gte: startDate }
                }
            },
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: '%Y-%m-%d',
                            date: '$createdAt',
                            timezone: 'UTC'
                        }
                    },
                    count: { $sum: 1 }
                }
            }
        ])

        // 3. Fetch daily application counts
        // Required for the Platform Overview graph
        const applicationStats = await applicationModel.aggregate([
            {
                $match: {
                    createdAt: { $gte: startDate }
                }
            },
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: '%Y-%m-%d',
                            date: '$createdAt',
                            timezone: 'UTC'
                        }
                    },
                    count: { $sum: 1 }
                }
            }
        ])

        // Convert aggregation results into lookup objects
        const userCountMap = {}
        userStats.forEach(item => {
            userCountMap[item._id] = item.count
        })

        const applicationCountMap = {}
        applicationStats.forEach(item => {
            applicationCountMap[item._id] = item.count
        })

        // 4. Create chart data for all 30 days
        // Missing dates will have a count of zero
        const platformOverview = []

        for (let i = 0; i < 30; i++) {
            const date = new Date(startDate)
            date.setUTCDate(date.getUTCDate() + i)

            const dateKey = date.toISOString().split('T')[0]

            platformOverview.push({
                date: dateKey,
                users: userCountMap[dateKey] || 0,
                applications: applicationCountMap[dateKey] || 0
            })
        }

        // 5. Fetch recent user and recruiter registrations
        const recentUsers = await userModel.find({
            role: { $in: ['jobSeeker', 'recruiter'] }
        })
            .select('username companyName role createdAt')
            .sort({ createdAt: -1 })
            .limit(6)

        // 6. Fetch recent job postings
        const recentJobs = await jobModel.find()
            .select('title companyName postedBy createdAt')
            .populate('postedBy', 'username companyName')
            .sort({ createdAt: -1 })
            .limit(6)

        // 7. Combine user, recruiter and job activities
        const activities = []

        // User and recruiter registrations
        recentUsers.forEach(user => {
            if (user.role === 'recruiter') {
                activities.push({
                    type: 'recruiter',
                    title: 'New recruiter registered',
                    description: user.companyName || user.username,
                    createdAt: user.createdAt
                })
            } else {
                activities.push({
                    type: 'user',
                    title: 'New user registered',
                    description: user.username,
                    createdAt: user.createdAt
                })
            }
        })

        // Job postings
        recentJobs.forEach(job => {
            activities.push({
                type: 'job',
                title: 'New job posted',
                description: job.title,
                company: job.companyName || job.postedBy?.companyName || '',
                createdAt: job.createdAt
            })
        })

        // Sort all activities and select the latest six
        const recentActivities = activities
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, 6)

        // 8. Send dashboard data
        res.status(200).json({
            message: 'Admin dashboard data fetched successfully',
            platformOverview,
            recentActivities
        })

    } catch (error) {
        console.error('Admin dashboard error:', error.message)

        res.status(500).json({
            message: 'Failed to fetch admin dashboard data',
            error: error.message
        })
    }
}

