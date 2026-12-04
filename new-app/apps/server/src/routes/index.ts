import { Router } from "express";
import { originGuard } from "../auth.js";
import studentRoutes from "./student.js";
import teacherRoutes from "./teacher.js";

const router=Router();
router.use((req,_res,next)=>["POST","PUT","PATCH","DELETE"].includes(req.method)?originGuard(req,_res,next):next());
router.use(studentRoutes);
router.use(teacherRoutes);

export default router;
