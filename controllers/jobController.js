const mongoose = require('mongoose')
const jobModel = require('../models/jobModel')
const userModel = require('../models/userModel')
const applicationModel = require('../models/applicationModel')
const parseApplicationDeadline = require('../utils/jobDeadline')
const escapeRegex = (text) => {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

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
        res.status(201).json({
            message: 'Job posted successfully. Awaiting Admin approval.',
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
            moderationStatus: 'approved',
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
        //pagination
        const currentPage = Math.max(1, Number(page) || 1)
        const pageSize = Math.min(50, Math.max(1, Number(limit) || 10))
        const skip = (currentPage - 1) * pageSize

        // Fetch jobs for the current page
        const jobs = await jobModel.find(filter).populate('postedBy', 'companyLogo').sort({ createdAt: -1 }).skip(skip).limit(pageSize)
        // Count all matching jobs
        const totalJobs = await jobModel.countDocuments(filter)
        // Calculate total pages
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
            moderationStatus: 'approved',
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

        job.moderationStatus = 'pending'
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