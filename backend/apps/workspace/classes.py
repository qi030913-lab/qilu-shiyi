"""班级归属链路（学生侧）：凭邀请码入班 → 归属同步 → 入班后方可发布作品。

教师建班 / 重置邀请码在 teaching.py（TeacherAuth 路由内再细分教师权限），
本模块端点仅面向学生，避免与 teaching 的 GET /workspace/classes 路径方法冲突。
"""

from __future__ import annotations

from ninja import Router
from ninja.schema import Schema

from apps.accounts.models import Class, ClassStudent
from apps.common.api_errors import ApiError, conflict, forbidden, not_found
from apps.common.api_schemas import iso
from apps.common.api_security import BearerAuth
from apps.common.choices import UserRole

router = Router(tags=["班级归属"], auth=BearerAuth())


class JoinIn(Schema):
    inviteCode: str


class MyClassOut(Schema):
    id: int
    name: str
    school: str
    teacherName: str
    studentCount: int
    joinedAt: str


def _require_student(user) -> None:
    if user.role != UserRole.STUDENT:
        raise forbidden("只有学生可以加入班级", "forbidden_role")


@router.post("/workspace/classes/join", response=MyClassOut, summary="学生凭邀请码入班")
def join_class(request, payload: JoinIn):
    user = request.auth
    _require_student(user)

    code = (payload.inviteCode or "").strip().upper()
    if not code:
        raise ApiError(422, "请输入入班邀请码", "invite_code_required")
    clazz = Class.objects.filter(invite_code=code).select_related("teacher").first()
    if clazz is None:
        raise not_found("邀请码无效，请向带班教师确认", "invite_code_invalid")

    if ClassStudent.objects.filter(clazz=clazz, student=user).exists():
        raise conflict("你已在该班级中，无需重复加入", "already_in_class")

    membership = ClassStudent.objects.create(clazz=clazz, student=user)
    # 班级为归属权威：回填班级名与学校，保证档案、作品署名与班级一致
    updates = ["updated_at"]
    user.class_name = clazz.name
    updates.append("class_name")
    if clazz.school:
        user.school = clazz.school
        updates.append("school")
    user.save(update_fields=updates)
    return MyClassOut(
        id=clazz.id,
        name=clazz.name,
        school=clazz.school,
        teacherName=clazz.teacher.display_name if clazz.teacher else "",
        studentCount=clazz.students.count(),
        joinedAt=iso(membership.created_at),
    )


@router.get("/workspace/classes/mine", response=list[MyClassOut], summary="我加入的班级（学生）")
def my_classes(request):
    user = request.auth
    _require_student(user)
    memberships = (
        ClassStudent.objects.filter(student=user)
        .select_related("clazz", "clazz__teacher")
        .order_by("-created_at")
    )
    return [
        MyClassOut(
            id=m.clazz.id,
            name=m.clazz.name,
            school=m.clazz.school,
            teacherName=m.clazz.teacher.display_name if m.clazz.teacher else "",
            studentCount=m.clazz.students.count(),
            joinedAt=iso(m.created_at),
        )
        for m in memberships
    ]
