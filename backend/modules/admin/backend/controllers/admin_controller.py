"""Unified Admin Controller Facade composing focused MVC controllers."""

from backend.modules.admin.backend.controllers.admin_auth_controller import AdminAuthController
from backend.modules.admin.backend.controllers.admin_ops_controller import AdminOpsController
from backend.modules.admin.backend.controllers.admin_user_controller import AdminUserController


class AdminController(AdminAuthController, AdminOpsController, AdminUserController):
    """Facade composing Auth, Operations, and User Management endpoints."""
