import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/di/core_providers.dart';
import '../../../auth/domain/entities/user.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../data/repositories/dashboard_repository_impl.dart';
import '../../domain/entities/dashboard_summary.dart';
import '../../domain/repositories/dashboard_repository.dart';
import '../../domain/usecases/get_dashboard_summary.dart';

final dashboardRepositoryProvider = Provider<DashboardRepository>(
  (ref) =>
      DashboardRepositoryImpl(api: ref.watch(apiClientProvider), store: ref.watch(dashboardStoreProvider)),
);

final getDashboardSummaryProvider = Provider(
  (ref) => GetDashboardSummary(ref.watch(dashboardRepositoryProvider)),
);

final dashboardProvider = FutureProvider.autoDispose<DashboardSummary>((ref) {
  final role = ref.watch(authControllerProvider).value?.user.role ?? Role.cliente;
  return ref.watch(getDashboardSummaryProvider).call(role);
});
