"""用户与组织：自定义 User、班级、通知、审计日志。

AUTH_USER_MODEL 必须在首次 migrate 前锁定（见 config/settings/base.py），
上线后不可更换用户模型。
"""

from django.contrib.auth.models import AbstractUser
from django.db import models

from apps.common.choices import UserRole
from apps.common.models import TimeStampedModel


class User(AbstractUser):
    """平台用户。docx 导入的历史条目只快照作者姓名，不建僵尸账号（user 留空）。"""

    role = models.CharField("角色", max_length=16, choices=UserRole.choices, default=UserRole.STUDENT)
    display_name = models.CharField("展示姓名", max_length=64, blank=True)
    school = models.CharField("学校", max_length=128, blank=True)
    college = models.CharField("学院", max_length=128, blank=True)
    class_name = models.CharField("班级", max_length=64, blank=True)
    avatar = models.ImageField("头像", upload_to="avatars/", blank=True, null=True)
    is_synthetic = models.BooleanField("演示合成数据", default=False)

    created_at = models.DateTimeField("创建时间", auto_now_add=True)
    updated_at = models.DateTimeField("更新时间", auto_now=True)

    class Meta:
        db_table = "users"
        verbose_name = "用户"
        verbose_name_plural = verbose_name
        indexes = [
            models.Index(fields=["role", "is_synthetic"], name="idx_user_role_synth"),
        ]

    def __str__(self) -> str:  # pragma: no cover - Admin 兜底
        return self.display_name or self.username


class Class(TimeStampedModel):
    """行政班 / 课程班，教师为带班老师；学生凭邀请码入班。"""

    INVITE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"

    name = models.CharField("班级名称", max_length=128)
    school = models.CharField("学校", max_length=128, blank=True)
    invite_code = models.CharField("入班邀请码", max_length=16, unique=True, blank=True)
    teacher = models.ForeignKey(
        User,
        verbose_name="带班教师",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="led_classes",
        limit_choices_to={"role": UserRole.TEACHER},
    )
    is_synthetic = models.BooleanField("演示合成数据", default=False)

    class Meta:
        db_table = "classes"
        verbose_name = "班级"
        verbose_name_plural = verbose_name
        unique_together = [("name", "school")]

    def __str__(self) -> str:  # pragma: no cover
        return f"{self.school}{self.name}" if self.school else self.name

    def save(self, *args, **kwargs) -> None:
        if not self.invite_code:
            self.invite_code = self.generate_invite_code()
        super().save(*args, **kwargs)

    @classmethod
    def generate_invite_code(cls, length: int = 8) -> str:
        """生成去除易混字符（0/O/1/I）的入班邀请码，唯一约束兜底冲突。"""
        import secrets

        for _ in range(10):
            code = "".join(secrets.choice(cls.INVITE_ALPHABET) for _ in range(length))
            if not Class.objects.filter(invite_code=code).exists():
                return code
        raise RuntimeError("邀请码生成冲突次数过多，请重试")


class ClassStudent(TimeStampedModel):
    """班-生关系（M2M 落表，便于后续加入学年份等属性）。"""

    clazz = models.ForeignKey(Class, verbose_name="班级", on_delete=models.CASCADE, related_name="students")
    student = models.ForeignKey(
        User,
        verbose_name="学生",
        on_delete=models.CASCADE,
        related_name="class_memberships",
        limit_choices_to={"role": UserRole.STUDENT},
    )

    class Meta:
        db_table = "class_students"
        verbose_name = "班级学生"
        verbose_name_plural = verbose_name
        unique_together = [("clazz", "student")]

    def __str__(self) -> str:  # pragma: no cover
        return f"{self.student}@{self.clazz}"


class Notification(TimeStampedModel):
    """站内通知：条目被续写/被策展/认领到期等。"""

    user = models.ForeignKey(User, verbose_name="接收人", on_delete=models.CASCADE, related_name="notifications")
    category = models.CharField("通知类型", max_length=32)
    title = models.CharField("标题", max_length=200)
    content = models.TextField("正文", blank=True)
    link = models.CharField("跳转链接", max_length=255, blank=True)
    read_at = models.DateTimeField("阅读时间", null=True, blank=True)

    class Meta:
        db_table = "notifications"
        verbose_name = "通知"
        verbose_name_plural = verbose_name
        indexes = [
            models.Index(fields=["user", "-created_at"], name="idx_notif_user_time"),
            models.Index(fields=["read_at"], name="idx_notif_unread"),
        ]

    def __str__(self) -> str:  # pragma: no cover
        return f"{self.title} -> {self.user}"


class AuditLog(models.Model):
    """关键操作审计：审核、删除、权限变更等。"""

    actor = models.ForeignKey(
        User,
        verbose_name="操作人",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_logs",
    )
    action = models.CharField("动作", max_length=64)
    target_type = models.CharField("对象类型", max_length=64)
    target_id = models.CharField("对象 ID", max_length=64, blank=True)
    detail = models.JSONField("明细", default=dict, blank=True)
    ip = models.GenericIPAddressField("IP", null=True, blank=True)
    created_at = models.DateTimeField("时间", auto_now_add=True, db_index=True)

    class Meta:
        db_table = "audit_logs"
        verbose_name = "审计日志"
        verbose_name_plural = verbose_name
        indexes = [
            models.Index(fields=["target_type", "target_id"], name="idx_audit_target"),
        ]

    def __str__(self) -> str:  # pragma: no cover
        return f"{self.action} {self.target_type}:{self.target_id}"
