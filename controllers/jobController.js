const mongoose = require('mongoose')
const jobModel = require('../models/jobModel')
const userModel = require('../models/userModel')
const applicationModel = require('../models/applicationModel')
const notificationModel = require('../models/notificationModel')
const parseApplicationDeadline = require('../utils/jobDeadline')
const escapeRegex = (text) => {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const Groq = require('groq-sdk')
const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
})

//CREATE JOB (->recruiter)
exports.createJobController = async (req, res) => {
    try {
        const { title, location, jobType, workMode, experienceLevel, salaryMin, salaryMax,
            skills, description, responsibilities, requirements, applicationDeadline } = req.body

        if (!title || !location || !jobType || !experienceLevel || !skills ||
            !description || !responsibilities || !requirements || !applicationDeadline) {
            return res.status(400).json({ message: 'Please provide all required job details' })
        }

        //helper function that converts input into a clean array of strings : convert comma seperated strings / arrays into clean arrays
        const normalizeList = (value, separator = ',') => {
            if (Array.isArray(value)) {
                return value.map(item => String(item).trim()).filter(Boolean)
            }
            if (typeof value === 'string') {
                return value.split(separator).map(item => item.trim()).filter(Boolean)
            }
            return []
        }
        //convert skills,responsibilities and requirements into arrays
        const skillList = normalizeList(skills, ',')
        const responsibilityList = normalizeList(responsibilities, '\n')
        const requirementList = normalizeList(requirements, '\n')

        //ensure lists contain atleast one valid item
        if (skillList.length === 0 || responsibilityList.length === 0 || requirementList.length === 0) {
            return res.status(400).json({ message: 'Skills, responsibilities and requirements must contain at least one item' })
        }

        //validate salary values
        const minSalary = (salaryMin === '' || salaryMin === null) ? null : Number(salaryMin)
        const maxSalary = (salaryMax === '' || salaryMax === null) ? null : Number(salaryMax)
        if (
            (minSalary !== null && (!Number.isFinite(minSalary) || minSalary < 0)) ||
            (maxSalary !== null && (!Number.isFinite(maxSalary) || maxSalary < 0))
        ) {
            return res.status(400).json({ message: 'Salary must be a valid non-negative number' })
        }

        if (minSalary !== null && maxSalary !== null && minSalary > maxSalary) {
            return res.status(400).json({ message: 'Minimum salary cannot be greater than maximum salary' })
        }

        //validate application deadline
        const deadline = parseApplicationDeadline(applicationDeadline)
        if (isNaN(deadline.getTime()) || deadline <= new Date()) {
            return res.status(400).json({ message: 'Application deadline must be a valid future date' })
        }

        //fetch the logged-in recruiter from MongoDB
        const recruiter = await userModel.findById(req.user.userId)
        if (!recruiter || recruiter.role !== 'recruiter') {
            return res.status(403).json({ message: 'Recruiter account not found' })
        }
        //create the job
        const job = new jobModel({
            title: title.trim(),
            companyName: recruiter.companyName,
            location: location.trim(),
            jobType,
            workMode,
            experienceLevel,
            salaryMin: minSalary,
            salaryMax: maxSalary,
            skills: skillList,
            description: description.trim(),
            responsibilities: responsibilityList,
            requirements: requirementList,
            applicationDeadline: deadline,
            postedBy: recruiter._id
        })
        await job.save()
        // Send job alerts to matching active job seekers
        try {
            const jobSeekers = await userModel.find({ role: 'jobSeeker', accountStatus: 'active' }).select('_id skills prefferdJobRole')
            //find existing alerts for this job to avoid duplicates
            const existingNotifications = await notificationModel.find({ type: 'job', relatedId: job._id }).select('recipient')
            const notifiedUsers = new Set(existingNotifications.map(notification => notification.recipient.toString()))
            const matchingJobSeekers = jobSeekers.filter(user => {
                // Match preferred job role (case-insensitive)
                const preferredRole = user.preferredJobRole?.trim().toLowerCase() || ''
                const jobTitle = job.title.trim().toLowerCase()

                const roleMatch = preferredRole &&
                    (jobTitle.includes(preferredRole) || preferredRole.includes(jobTitle))

                // Match at least one skill (case-insensitive)
                const userSkills = user.skills.map(skill => skill.trim().toLowerCase())
                const jobSkills = job.skills.map(skill => skill.trim().toLowerCase())

                const skillMatch = jobSkills.some(skill => userSkills.includes(skill))

                //alert criteria: Either role OR skill should match
                return (roleMatch || skillMatch) &&
                    !notifiedUsers.has(user._id.toString())
            })
            // Create notifications for matching job seekers
            if (matchingJobSeekers.length > 0) {
                await notificationModel.insertMany(
                    matchingJobSeekers.map(user => ({
                        recipient: user._id,
                        message: `A new job opportunity "${job.title}" has been posted by ${job.companyName}.`,
                        type: 'job',
                        relatedId: job._id,
                        link: `/jobs/${job._id}`
                    }))
                )
            }

            console.log(`${matchingJobSeekers.length} job alerts created`)
        } catch (notificationError) {
            // Notification failure should not affect successful job posting
            console.error('Job alert creation failed:', notificationError.message)
        }


        res.status(201).json({
            message: 'Job posted successfully.',
            job
        })
    } catch (error) {
        res.status(500).json({
            message: 'Failed to create job',
            error: error.message
        })
    }
}

//GET ALL PUBLIC JOBS
exports.getAllJobsController = async (req, res) => {
    try {
        const { keyword, location, jobType, workMode, experienceLevel, salaryMin, salaryMax,
            page = 1, limit = 10 } = req.query

        //only approved,active and non-expired jobs
        const filter = {
            moderationStatus: 'published',
            isActive: true,
            applicationDeadline: { $gte: new Date() }
        }
        //1. search by title, company name or skills
        if (keyword) {
            const safeKeyword = escapeRegex(keyword)
            filter.$or = [
                { title: { $regex: safeKeyword, $options: 'i' } },
                { companyName: { $regex: safeKeyword, $options: 'i' } },
                { skills: { $regex: safeKeyword, $options: 'i' } }
            ]
        }
        //2.search by location
        if (location) {
            const safeLocation = escapeRegex(location)
            filter.location = { $regex: safeLocation, $options: 'i' }
        }

        //3.filter by job type
        if (jobType) {
            const jobTypes = jobType.split(',')
            filter.jobType = { $in: jobTypes }
        }
        //4.fiter by work mode
        if (workMode) {
            const workModes = workMode.split(',')
            filter.workMode = { $in: workModes }
        }
        //5.filter by experience level
        if (experienceLevel) {
            const experienceLevels = experienceLevel.split(',')
            filter.experienceLevel = { $in: experienceLevels }
        }
        // 6. Filter by salary range
        if (salaryMin !== undefined || salaryMax !== undefined) {
            const min = salaryMin !== undefined ? Number(salaryMin) : 0
            const max = salaryMax !== undefined ? Number(salaryMax) : null

            if (
                !Number.isFinite(min) || min < 0 ||
                (max !== null && (!Number.isFinite(max) || max < min))
            ) {
                return res.status(400).json({
                    message: 'Invalid salary filter'
                })
            }

            if (max !== null) {
                filter.salaryMin = { $lte: max }
                filter.salaryMax = { $gte: min }
            } else {
                filter.salaryMax = { $gte: min }
            }
        }
    // Get applied job IDs
let appliedJobIds = []

if (req.user && req.user.role === 'jobSeeker') {
    const applications = await applicationModel.find({
        applicant: req.user.userId
    }).select('job')

    appliedJobIds = applications.map(application => application.job)
}

// Exclude already-applied jobs
const finalFilter = {
    ...filter,
    ...(appliedJobIds.length > 0 && {
        _id: { $nin: appliedJobIds }
    })
}

        // Pagination
        const currentPage = Math.max(1, Number(page) || 1)
        const pageSize = Math.min(50, Math.max(1, Number(limit) || 10))
        const skip = (currentPage - 1) * pageSize

        // Fetch jobs after filtering applied jobs
        const jobs = await jobModel.find(finalFilter)
            .populate('postedBy', 'companyLogo')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(pageSize)

        // Count remaining jobs
        const totalJobs = await jobModel.countDocuments(finalFilter)

        const totalPages = Math.ceil(totalJobs / pageSize)
        res.status(200).json({
            message: 'Jobs fetched successfully',
            jobs,
            pagination: {
                currentPage,
                totalPages,
                totalJobs,
                pageSize
            }
        })
    } catch (error) {
        res.status(500).json({
            message: 'Failed to fetch jobs',
            error: error.message
        })
    }
}

// GET SINGLE PUBLIC JOB
exports.getSingleJobController = async (req, res) => {
    try {
        const { id } = req.params
        //validate the job id
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({ message: 'Invalid job ID' })
        }
        //fetch only publicly available jobs
        const job = await jobModel.findOne({
            _id: id,
            moderationStatus: 'published',
            isActive: true,
            applicationDeadline: { $gte: new Date() }
        }).populate('postedBy', 'companyLogo')

        if (!job) {
            return res.status(404).json({ message: 'Job not found or no longer available' })
        }

        res.status(200).json({
            message: 'Job fetched successfully',
            job
        })
    } catch (error) {
        res.status(500).json({
            message: 'Failed to fetch job',
            error: error.message
        })
    }
}

//UPDATE JOB (->recruiter)
exports.updateJobController = async (req, res) => {
    try {
        const { id } = req.params
        //validate job id
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({ message: 'Invalid job ID' })
        }
        const job = await jobModel.findById(id)
        if (!job) {
            return res.status(404).json({ message: 'Job not found' })
        }
        //check job ownership
        if (job.postedBy.toString() !== req.user.userId) {
            return res.status(403).json({ message: 'You are not authorized to update this job' })
        }
        //only allow editable fields
        const allowedFields = ['title', 'location', 'jobType', 'workMode', 'experienceLevel', 'salaryMin', 'salaryMax', 'skills',
            'description', 'responsibilities', 'requirements', 'applicationDeadline']

        const updates = {}
        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field]
            }
        })
        //Check whether any valid fields were sent (ie if no editable fields are provided)
        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ message: 'No valid job fields provided for update' })
        }
        // Normalize list fields
        const normalizeList = (value, separator = ',') => {
            if (Array.isArray(value)) {
                return value.map(item => String(item).trim()).filter(Boolean)
            }
            if (typeof value === 'string') {
                return value.split(separator).map(item => item.trim()).filter(Boolean)
            }
            return []
        }

        if (updates.skills !== undefined) {
            updates.skills = normalizeList(updates.skills, ',')
        }
        if (updates.responsibilities !== undefined) {
            updates.responsibilities = normalizeList(updates.responsibilities, '\n')
        }
        if (updates.requirements !== undefined) {
            updates.requirements = normalizeList(updates.requirements, '\n')
        }

        const finalSkills = updates.skills !== undefined ? updates.skills : job.skills
        const finalResponsibilities = updates.responsibilities !== undefined ? updates.responsibilities : job.responsibilities
        const finalRequirements = updates.requirements !== undefined ? updates.requirements : job.requirements

        if (finalSkills.length === 0 || finalResponsibilities.length === 0 || finalRequirements.length === 0) {
            return res.status(400).json({ message: 'Skills, responsibilities and requirements must contain at least one item' })
        }

        //validate salary
        if (updates.salaryMin !== undefined) {
            updates.salaryMin = (updates.salaryMin === '' || updates.salaryMin === null) ? null : Number(updates.salaryMin)
        }
        if (updates.salaryMax !== undefined) {
            updates.salaryMax = (updates.salaryMax === '' || updates.salaryMax === null) ? null : Number(updates.salaryMax)
        }
        //If an updated value exists, use it. Otherwise, use the current value stored in the job.
        const finalSalaryMin = updates.salaryMin !== undefined ? updates.salaryMin : job.salaryMin
        const finalSalaryMax = updates.salaryMax !== undefined ? updates.salaryMax : job.salaryMax

        if (
            (finalSalaryMin !== null && (!Number.isFinite(finalSalaryMin) || finalSalaryMin < 0)) ||
            (finalSalaryMax !== null && (!Number.isFinite(finalSalaryMax) || finalSalaryMax < 0))
        ) {
            return res.status(400).json({ message: 'Salary must be a valid non-negative number' })
        }
        if (finalSalaryMin !== null && finalSalaryMax !== null && finalSalaryMin > finalSalaryMax) {
            return res.status(400).json({ message: 'Minimum salary cannot be greater than maximum salary' })
        }
        //validate application deadline
        if (updates.applicationDeadline !== undefined) {
            const deadline = parseApplicationDeadline(updates.applicationDeadline)
            if (isNaN(deadline.getTime()) || deadline <= new Date()) {
                return res.status(400).json({ message: 'Application deadline must be a valid future date' })
            }
            updates.applicationDeadline = deadline
        }

        //apply the updates to the job
        Object.assign(job, updates)
        await job.save()
        res.status(200).json({
            message: 'Job updated successfully. Awaiting Admin approval.',
            job
        })

    } catch (error) {
        if (error.name === 'ValidationError') {
            return res.status(400).json({
                message: 'Validation failed',
                error: error.message
            })
        }
        res.status(500).json({
            message: 'Failed to update job',
            error: error.message
        })

    }
}

//DELETE (CLOSE) JOB (->recruiter)
exports.deleteJobController = async (req, res) => {
    try {
        const { id } = req.params
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({ message: 'Invalid job ID' })
        }
        const job = await jobModel.findById(id)
        if (!job) {
            return res.status(404).json({ message: 'Job not found' })
        }
        //check job ownership
        if (job.postedBy.toString() !== req.user.userId) {
            return res.status(403).json({ message: 'You are not authorized to close this job' })
        }
        //cose the job
        job.isActive = false
        await job.save()
        res.status(200).json({
            message: 'Job closed successfully',
            deletedJob: {
                title: job.title,
                companyName: job.companyName
            }
        })
    } catch (error) {
        res.status(500).json({
            message: 'Failed to close job'
        })
    }
}

// Get all jobs posted by the logged-in recruiter (->recruiter)
exports.getMyJobsController = async (req, res) => {
    try {
        // Only recruiters can access this endpoint
        if (req.user.role !== 'recruiter') {
            return res.status(403).json({ message: 'Access denied. Recruiters only.' })
        }
        // Fetch jobs posted by this recruiter
        const jobs = await jobModel.find({ postedBy: req.user.userId }).sort({ createdAt: -1 }).lean()
        // If recruiter has not posted any jobs
        if (jobs.length === 0) {
            return res.status(200).json({
                message: 'No jobs posted yet', jobs: []
            })
        }
        //get all job ids (to find applications associated with those jobs)
        const jobIds = jobs.map(job => job._id)

        //calculate applicant counts for each job
        //applicantCount: Total applications received, including withdrawn applications.
        // activeApplicantCount: Applications excluding withdrawn applications.
        const applicantCounts = await applicationModel.aggregate([
            { $match: { job: { $in: jobIds } } },//Find applications whose job ID matches any of the recruiter's job IDs
            {
                $group: { //group applications by their job ID
                    _id: '$job',
                    applicantCount: { $sum: 1 },//counts every application in that group
                    activeApplicantCount: { $sum: { $cond: [{ $ne: ['$status', 'Withdrawn'] }, 1, 0] } }
                }
            }//$cond works like an if-else condition. $cond: [condition, valueIfTrue, valueIfFalse]
            //Is the application status NOT equal to Withdrawn? If yes, return 1. If no, return 0.
        ])

        // Attach applicant counts to each job
        const jobsWithApplicants = jobs.map(job => {
            const applicationData = applicantCounts.find(item => item._id.toString() === job._id.toString())//item._id: Job ID from the aggregation result.  job._id: Job ID from the original jobs array.
            return {
                ...job,//copies all existing job properties into the new object
                applicantCount: applicationData?.applicantCount || 0,
                activeApplicantCount: applicationData?.activeApplicantCount || 0
            }
        })
        return res.status(200).json({
            message: 'Recruiter jobs fetched successfully',
            jobs: jobsWithApplicants
        })
    } catch (error) {
        return res.status(500).json({
            message: 'Failed to fetch recruiter jobs',
            error: error.message
        })
    }
}

// GET SINGLE JOB POSTED BY RECRUITER (->recruiter)
exports.getMySingleJobController = async (req, res) => {
    try {
        const { id } = req.params

        // Validate job ID
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({ message: 'Invalid job ID' })
        }

        // Fetch only the job belonging to the logged-in recruiter
        const job = await jobModel.findOne({
            _id: id,
            postedBy: req.user.userId
        }).populate('postedBy', 'companyLogo')

        if (!job) {
            return res.status(404).json({ message: 'Job not found' })
        }

        return res.status(200).json({
            message: 'Job fetched successfully',
            job
        })

    } catch (error) {
        return res.status(500).json({
            message: 'Failed to fetch job',
            error: error.message
        })
    }
}


// GET PERSONALIZED JOB MATCH FOR A SINGLE JOB (->jobSeeker)
exports.getJobMatchController = async (req, res) => {
    try {
        const { id } = req.params

        // 1. Validate job ID
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                message: 'Invalid job ID'
            })
        }

        // 2. Fetch the logged-in job seeker's profile
        const user = await userModel.findById(req.user.userId)

        if (!user || user.role !== 'jobSeeker') {
            return res.status(404).json({
                message: 'Job seeker profile not found'
            })
        }

        // 3. Fetch only the requested publicly available job
        const job = await jobModel.findOne({
            _id: id,
            moderationStatus: 'published',
            isActive: true,
            applicationDeadline: { $gte: new Date() }
        }).populate('postedBy', 'companyLogo').lean()

        if (!job) {
            return res.status(404).json({
                message: 'Job not found or no longer available'
            })
        }

        // 4. Normalize candidate skills
        const userSkills = (user.skills || []).map(skill =>
            skill.trim().toLowerCase()
        )

        // 5. Normalize job skills
        const jobSkills = (job.skills || []).map(skill =>
            skill.trim().toLowerCase()
        )

        // 6. Find matching and missing skills
        const matchingSkills = job.skills.filter(skill =>
            userSkills.includes(skill.trim().toLowerCase())
        )

        const missingSkills = job.skills.filter(skill =>
            !userSkills.includes(skill.trim().toLowerCase())
        )

        // 7. Calculate skill match percentage
        const skillMatch = jobSkills.length > 0
            ? (matchingSkills.length / jobSkills.length) * 100
            : 0

        // 8. Check preferred job role
        const preferredRole = user.preferredJobRole?.trim().toLowerCase() || ''
        const jobTitle = job.title.trim().toLowerCase()

        const roleMatch = preferredRole &&
            (jobTitle.includes(preferredRole) ||
                preferredRole.includes(jobTitle))

        // 9. Check experience compatibility
        const experienceMap = {
            'Fresher': 0,
            'Less than 1 year': 0.5,
            '1-3 years': 2,
            '3-5 years': 4,
            '5+ years': 5
        }

        const candidateExperience = experienceMap[user.experienceLevel]

        const experienceRanges = {
            'Fresher': [0, 0],
            'Entry-level': [0, 1],
            'Mid-level': [1, 5],
            'Senior-level': [5, Infinity]
        }

        const requiredExperience = experienceRanges[job.experienceLevel]

        const experienceMatch =
            candidateExperience !== undefined &&
            requiredExperience &&
            candidateExperience >= requiredExperience[0] &&
            candidateExperience <= requiredExperience[1]

        // 10. Calculate overall match percentage
        let totalWeight = 0
        let obtainedScore = 0

        // Skills: 70%
        if (userSkills.length > 0) {
            totalWeight += 70
            obtainedScore += (skillMatch / 100) * 70
        }

        // Preferred job role: 20%
        if (preferredRole) {
            totalWeight += 20
            if (roleMatch) obtainedScore += 20
        }

        // Experience level: 10%
        if (candidateExperience !== undefined) {
            totalWeight += 10
            if (experienceMatch) obtainedScore += 10
        }

        const matchPercentage = totalWeight > 0
            ? Math.round((obtainedScore / totalWeight) * 100)
            : 0

        // 11. Return the job and its match information
        return res.status(200).json({
            message: 'Job match calculated successfully',
            match: {
                job,
                matchPercentage,
                matchingSkills,
                missingSkills
            }
        })

    } catch (error) {
        return res.status(500).json({
            message: 'Failed to calculate job match',
            error: error.message
        })
    }
}

// AI JOB DESCRIPTION GENERATOR (->recruiter)
exports.generateJobDescriptionController = async (req, res) => {
    try {
        const {
            title,
            skills,
            experienceLevel,
            jobType,
            workMode,
            location
        } = req.body

        // Validate required inputs
        if (!title || !skills || !experienceLevel) {
            return res.status(400).json({
                message: 'Job title, skills and experience level are required'
            })
        }

        // Normalize skills into an array
        const skillList = Array.isArray(skills)
            ? skills.map(skill => String(skill).trim()).filter(Boolean)
            : String(skills).split(',').map(skill => skill.trim()).filter(Boolean)

        if (skillList.length === 0) {
            return res.status(400).json({
                message: 'Please provide at least one required skill'
            })
        }

        if (skillList.length > 30) {
            return res.status(400).json({
                message: 'Please provide no more than 30 skills'
            })
        }

        const prompt = `
You are an expert recruitment assistant.

Generate professional and realistic job posting content using the details below.

Job Title: ${String(title).trim().slice(0, 100)}
Required Skills: ${skillList.join(', ')}
Experience Level: ${String(experienceLevel).trim()}
Job Type: ${jobType || 'Not specified'}
Work Mode: ${workMode || 'Not specified'}
Location: ${location || 'Not specified'}

Generate the following:

1. description:
A clear and professional job overview explaining the role and its purpose.
Write approximately 100-150 words.

2. responsibilities:
Provide 5-7 specific day-to-day responsibilities as an array of strings.

3. requirements:
Provide 5-7 relevant qualifications and requirements as an array of strings.

Important instructions:
- Keep the content relevant to the given job title and skills.
- Do not invent company details, salary information, or benefits.
- Do not assume qualifications or experience that were not provided.
- Use clear, professional and recruiter-friendly language.
- Avoid repeating the same points.
`

        const response = await groq.chat.completions.create({
            model: 'openai/gpt-oss-20b',
            messages: [
                {
                    role: 'system',
                    content: 'You are a professional job description generator. Generate accurate, relevant job posting content and follow the requested JSON structure.'
                },
                {
                    role: 'user',
                    content: prompt
                }
            ],
            response_format: {
                type: 'json_schema',
                json_schema: {
                    name: 'job_description',
                    strict: true,
                    schema: {
                        type: 'object',
                        properties: {
                            description: {
                                type: 'string'
                            },
                            responsibilities: {
                                type: 'array',
                                items: {
                                    type: 'string'
                                }
                            },
                            requirements: {
                                type: 'array',
                                items: {
                                    type: 'string'
                                }
                            }
                        },
                        required: [
                            'description',
                            'responsibilities',
                            'requirements'
                        ],
                        additionalProperties: false
                    }
                }
            },
            temperature: 0.5,
            max_completion_tokens: 2048
        })

        const generatedContent = JSON.parse(
            response.choices[0].message.content
        )

        return res.status(200).json({
            message: 'Job description generated successfully',
            generatedContent
        })

    } catch (error) {
        console.error('AI Job Description Generation Error:', error.message)

        return res.status(500).json({
            message: 'Unable to generate job description. Please try again.',
            error: error.message
        })
    }
}