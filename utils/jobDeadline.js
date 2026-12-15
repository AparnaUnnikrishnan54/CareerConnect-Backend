const parseApplicationDeadline=(value)=>{
    
    //check whether the input is a string and whether it follows the exact YYYY-MM-DD format.
    if(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)){
        
        //convert the date-only string into the end of the day
        const deadline = new Date(`${value}T18:29:59.999Z`)

        //validate the converted Date object
        if(!Number.isNaN(deadline.getTime())&&deadline.toISOString().startsWith(value)){
            //If both validation checks pass, we return the valid Date object.
            return deadline
        }
        return null
    }
    //if the input doesn't match the date-only pattern, converts the supplied date-time string into a Date object
    //eg: value = "2026-12-31T15:30:00.000Z"
    const deadline=new Date(value)
    //if timestamp valid return date obj else return null
    return Number.isNaN(deadline.getTime())?null:deadline
}
module.exports=parseApplicationDeadline