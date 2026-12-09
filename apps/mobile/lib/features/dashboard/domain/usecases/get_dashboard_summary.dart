import '../../../auth/domain/entities/user.dart';
import '../entities/dashboard_summary.dart';
import '../repositories/dashboard_repository.dart';

/// Solo pide alertas si el rol tiene permiso (evita un 403 para campo y cliente).
class GetDashboardSummary {
  const GetDashboardSummary(this._repository);

  final DashboardRepository _repository;

  Future<DashboardSummary> call(Role role) => _repository.load(includeAlerts: role.canViewAlerts);
}
