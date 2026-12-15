const fs = require('fs')
const path = require('path')

// const { GoogleGenAI } = require('@google/genai')
const Groq = require('groq-sdk')
const { PDFParse } = require('pdf-parse')

const applicationModel = require('../models/applicationModel')

// exports.generateInterviewPrepController = async (req, res) => {
//     let parser
//     try {
//         const { jobId } = req.params
//         // 1. Find the job seeker's application for the selected job
//         const application = await applicationModel.findOne({
//             job: jobId,
//             applicant: req.user.userId,
//             status: { $in: ['Applied', 'Shortlisted', 'Interview'] }
//         })
//             .populate('job')
//             .populate('applicant')

//         if (!application) {
//             return res.status(404).json({
//                 message: 'No active application found for this job.'
//             })
//         }
//         // 2. Get job and applicant details
//         const job = application.job
//         const applicant = application.applicant
//         if (!job || !applicant) {
//             return res.status(404).json({
//                 message: 'Job or applicant details not found.'
//             })
//         }

//         // 3. Locate the resume submitted with this application
//         if (!application.resumeSnapshot) {
//             return res.status(404).json({
//                 message: 'No resume found for this application.'
//             })
//         }
        
//         //extracts only the filename from a complete path
//         const resumeFilename = path.basename(application.resumeSnapshot.replace(/\\/g, '/'))
//         //constructs the correct location of that PDF file on backend eg: backend/uploads/resumes/resume_123.pdf
//         const resumePath = path.join(__dirname, '../uploads/resumes', resumeFilename)
//         if (!fs.existsSync(resumePath)) {
//             return res.status(404).json({
//                 message: 'Submitted resume PDF file not found.'
//             })
//         }

//         // 4. Extract text from the submitted resume
//         const resumeBuffer = fs.readFileSync(resumePath)

//         if (resumeBuffer.subarray(0, 5).toString() !== '%PDF-') {
//             return res.status(400).json({
//                 message: 'The submitted resume is not a valid PDF.'
//             })
//         }

//         parser = new PDFParse({ data: resumeBuffer })

//         const pdfResult = await parser.getText()
//         const resumeText = pdfResult.text.trim()

//         if (!resumeText) {
//             return res.status(400).json({
//                 message: 'Unable to extract text from the submitted resume.'
//             })
//         }

//         // 5. Check Gemini API key
//         if (!process.env.GEMINI_API_KEY) {
//             return res.status(500).json({
//                 message: 'Gemini API key is not configured.'
//             })
//         }

//         const ai = new GoogleGenAI({
//             apiKey: process.env.GEMINI_API_KEY
//         })

//         // 6. Prepare information for Gemini
//         const prompt = `
// You are an experienced technical interviewer and career coach.

// Generate a personalised interview preparation guide for the following job seeker.

// JOB DETAILS:
// Job Title: ${job.title || ''}
// Company: ${job.companyName || ''}
// Description: ${job.description || ''}
// Requirements: ${job.requirements || ''}
// Responsibilities: ${job.responsibilities || ''}
// Required Skills: ${Array.isArray(job.skills) ? job.skills.join(', ') : job.skills || ''}
// Experience Level: ${job.experienceLevel || ''}

// CANDIDATE DETAILS:
// Name: ${applicant.username || ''}
// Skills: ${applicant.skills?.join(', ') || ''}
// Experience Level: ${applicant.experienceLevel || 'Not specified'}
// Education: ${applicant.education?.degree || ''}
// Institution: ${applicant.education?.institution || ''}

// SUBMITTED RESUME:
// ${resumeText}

// INSTRUCTIONS:
// 1. Generate 5 technical interview questions relevant to the job and candidate's skills.
// 2. Generate 5 HR and behavioural interview questions.
// 3. Generate 5 questions based specifically on the candidate's submitted resume.
// 4. Provide a clear, helpful sample answer for every question.
// 5. Provide one practical tip for every question.
// 6. Keep answers suitable for a fresher or the candidate's stated experience level.
// 7. Do not invent experience, projects, achievements or skills that are not present in the resume.
// 8. Make the questions relevant to the selected job.

// Return ONLY valid JSON in the following structure:

// {
//     "technicalQuestions": [
//         {
//             "question": "Question text",
//             "sampleAnswer": "Sample answer",
//             "tip": "Interview tip"
//         }
//     ],
//     "hrQuestions": [
//         {
//             "question": "Question text",
//             "sampleAnswer": "Sample answer",
//             "tip": "Interview tip"
//         }
//     ],
//     "resumeQuestions": [
//         {
//             "question": "Question text",
//             "sampleAnswer": "Sample answer",
//             "tip": "Interview tip"
//         }
//     ],
//     "preparationTips": [
//         "Preparation tip 1",
//         "Preparation tip 2",
//         "Preparation tip 3",
//         "Preparation tip 4",
//         "Preparation tip 5"
//     ]
// }
// `
//         // 7. Generate interview preparation using Gemini
//         //This calls Google's Gemini API to generate content using the prompt we provide
//         const response = await ai.models.generateContent({
//             model: 'gemini-3.1-flash-lite',
//             contents: prompt,
//             config: {
//                 responseMimeType: 'application/json'
//             }
//         })

//         //converts that JSON-formatted text into a JavaScript object
//         const interviewPrep = JSON.parse(response.text)

//         // 8. Send the generated preparation guide
//         return res.status(200).json({
//             message: 'Interview preparation generated successfully.',
//             interviewPrep
//         })

//     } catch (error) {
//         console.error('AI Interview Preparation Error:', error)

//         return res.status(500).json({
//             message: 'Unable to generate interview preparation. Please try again.'
//         })
//     }

// }

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
})

exports.generateInterviewPrepController = async (req, res) => {
    let parser

    try {
        const { jobId } = req.params

        // 1. Find the job seeker's application for the selected job
        const application = await applicationModel.findOne({
            job: jobId,
            applicant: req.user.userId,
            status: { $in: ['Applied', 'Shortlisted', 'Interview'] }
        })
            .populate('job')
            .populate('applicant')

        if (!application) {
            return res.status(404).json({
                message: 'No active application found for this job.'
            })
        }

        // 2. Get job and applicant details
        const job = application.job
        const applicant = application.applicant

        if (!job || !applicant) {
            return res.status(404).json({
                message: 'Job or applicant details not found.'
            })
        }

        // 3. Locate the submitted resume
        if (!application.resumeSnapshot) {
            return res.status(404).json({
                message: 'No resume found for this application.'
            })
        }

        const resumeFilename = path.basename(
            application.resumeSnapshot.replace(/\\/g, '/')
        )

        const resumePath = path.join(
            __dirname,
            '../uploads/resumes',
            resumeFilename
        )

        if (!fs.existsSync(resumePath)) {
            return res.status(404).json({
                message: 'Submitted resume PDF file not found.'
            })
        }

        // 4. Extract text from the submitted resume
        const resumeBuffer = fs.readFileSync(resumePath)

        if (resumeBuffer.subarray(0, 5).toString() !== '%PDF-') {
            return res.status(400).json({
                message: 'The submitted resume is not a valid PDF.'
            })
        }

        parser = new PDFParse({ data: resumeBuffer })

        const pdfResult = await parser.getText()
        const resumeText = pdfResult.text.trim()

        if (!resumeText) {
            return res.status(400).json({
                message: 'Unable to extract text from the submitted resume.'
            })
        }

        // 5. Check Groq API key
        if (!process.env.GROQ_API_KEY) {
            return res.status(500).json({
                message: 'Groq API key is not configured.'
            })
        }

        // 6. Prepare information for Groq
        const prompt = `
You are an experienced technical interviewer and career coach.

Generate a personalised interview preparation guide for the following job seeker.

JOB DETAILS:
Job Title: ${job.title || ''}
Company: ${job.companyName || ''}
Description: ${job.description || ''}
Requirements: ${job.requirements || ''}
Responsibilities: ${job.responsibilities || ''}
Required Skills: ${Array.isArray(job.skills) ? job.skills.join(', ') : job.skills || ''}
Experience Level: ${job.experienceLevel || ''}

CANDIDATE DETAILS:
Name: ${applicant.username || ''}
Skills: ${applicant.skills?.join(', ') || ''}
Experience Level: ${applicant.experienceLevel || 'Not specified'}
Education: ${applicant.education?.degree || ''}
Institution: ${applicant.education?.institution || ''}

SUBMITTED RESUME:
${resumeText.substring(0, 20000)}

INSTRUCTIONS:
1. Generate 5 technical interview questions relevant to the job and candidate's skills.
2. Generate 5 HR and behavioural interview questions.
3. Generate 5 questions based specifically on the candidate's submitted resume.
4. Provide a clear, helpful sample answer for every question.
5. Provide one practical tip for every question.
6. Keep answers suitable for a fresher or the candidate's stated experience level.
7. Do not invent experience, projects, achievements or skills that are not present in the resume.
8. Make the questions relevant to the selected job.

Return ONLY valid JSON in the following structure:

{
    "technicalQuestions": [
        {
            "question": "Question text",
            "sampleAnswer": "Sample answer",
            "tip": "Interview tip"
        }
    ],
    "hrQuestions": [
        {
            "question": "Question text",
            "sampleAnswer": "Sample answer",
            "tip": "Interview tip"
        }
    ],
    "resumeQuestions": [
        {
            "question": "Question text",
            "sampleAnswer": "Sample answer",
            "tip": "Interview tip"
        }
    ],
    "preparationTips": [
        "Preparation tip 1",
        "Preparation tip 2",
        "Preparation tip 3",
        "Preparation tip 4",
        "Preparation tip 5"
    ]
}
`

        // 7. Generate interview preparation using Groq
        
const response = await groq.chat.completions.create({
    model: 'openai/gpt-oss-20b',

    messages: [
        {
            role: 'system',
            content: 'You are an interview preparation assistant. Generate accurate, personalised interview questions and answers. Return the requested structured JSON.'
        },
        {
            role: 'user',
            content: prompt
        }
    ],

    response_format: {
        type: 'json_schema',
        json_schema: {
            name: 'interview_preparation',
            strict: true,
            schema: {
                type: 'object',
                properties: {
                    technicalQuestions: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                question: { type: 'string' },
                                sampleAnswer: { type: 'string' },
                                tip: { type: 'string' }
                            },
                            required: ['question', 'sampleAnswer', 'tip'],
                            additionalProperties: false
                        }
                    },
                    hrQuestions: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                question: { type: 'string' },
                                sampleAnswer: { type: 'string' },
                                tip: { type: 'string' }
                            },
                            required: ['question', 'sampleAnswer', 'tip'],
                            additionalProperties: false
                        }
                    },
                    resumeQuestions: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: {
                                question: { type: 'string' },
                                sampleAnswer: { type: 'string' },
                                tip: { type: 'string' }
                            },
                            required: ['question', 'sampleAnswer', 'tip'],
                            additionalProperties: false
                        }
                    },
                    preparationTips: {
                        type: 'array',
                        items: {
                            type: 'string'
                        }
                    }
                },
                required: [
                    'technicalQuestions',
                    'hrQuestions',
                    'resumeQuestions',
                    'preparationTips'
                ],
                additionalProperties: false
            }
        }
    },

    temperature: 0.5,
    max_completion_tokens: 4096
})


        // 8. Convert JSON response into a JavaScript object
        const responseText = response.choices[0].message.content

        const interviewPrep = JSON.parse(responseText)

        // 9. Send the generated preparation guide
        return res.status(200).json({
            message: 'Interview preparation generated successfully.',
            interviewPrep
        })

    } catch (error) {
        console.error('AI Interview Preparation Error:', error)

        return res.status(500).json({
            message: 'Unable to generate interview preparation. Please try again.'
        })

    } finally {
        if (parser) {
            await parser.destroy().catch(err => {
                console.error('PDF parser cleanup error:', err)
            })
        }
    }
}