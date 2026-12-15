import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../features/admin/presentation/pages/alerts_page.dart';
import '../../features/admin/presentation/pages/audit_page.dart';
import '../../features/admin/presentation/pages/create_asset_page.dart';
import '../../features/admin/presentation/pages/movement_types_page.dart';
import '../../features/admin/presentation/pages/movements_feed_page.dart';
import '../../features/admin/presentation/pages/projects_page.dart';
import '../../features/admin/presentation/pages/users_page.dart';
import '../../features/assets/presentation/pages/asset_detail_page.dart';
import '../../features/assets/presentation/pages/inventory_page.dart';
import '../../features/assets/presentation/pages/scanner_page.dart';
import '../../features/auth/presentation/controllers/auth_controller.dart';
import '../../features/auth/presentation/pages/login_page.dart';
import '../../features/auth/presentation/pages/more_page.dart';
import '../../features/dashboard/presentation/pages/home_page.dart';
import '../../features/movements/presentation/pages/register_movement_page.dart';
import '../../features/movements/presentation/pages/sync_queue_page.dart';
import '../../features/phase1/presentation/pages/operations_hub_page.dart';
import '../../features/tracking/presentation/pages/live_dispatch_tracking_page.dart';
import '../widgets/app_shell.dart';

final routerProvider = Provider<GoRouter>((ref) {
  // Notifica a go_router cuando cambia la sesión para re-evaluar el redirect.
  final authChanges = ValueNotifier<int>(0);
  ref
    ..listen(authControllerProvider, (_, _) => authChanges.value++)
    ..onDispose(authChanges.dispose);

  return GoRouter(
    initialLocation: '/',
    refreshListenable: authChanges,
    redirect: (context, state) {
      final auth = ref.read(authControllerProvider);
      if (auth.isLoading && !auth.hasValue) return null;
      final loggedIn = auth.value != null;
      final atLogin = state.matchedLocation == '/login';
      if (!loggedIn) return atLogin ? null : '/login';
      return atLogin ? '/' : null;
    },
    routes: [
      GoRoute(path: '/login', builder: (_, _) => const LoginPage()),
      // Pestañas con barra inferior.
      ShellRoute(
        builder: (_, state, child) => AppShell(location: state.matchedLocation, child: child),
        routes: [
          GoRoute(path: '/', builder: (_, _) => const HomePage()),
          GoRoute(path: '/assets', builder: (_, _) => const InventoryPage()),
          GoRoute(path: '/sync', builder: (_, _) => const SyncQueuePage()),
          GoRoute(path: '/more', builder: (_, _) => const MorePage()),
        ],
      ),
      // Pantallas a pantalla completa.
      GoRoute(path: '/scan', builder: (_, _) => const ScannerPage()),
      GoRoute(path: '/tracking', builder: (_, _) => const LiveDispatchTrackingPage()),
      GoRoute(path: '/operaciones', builder: (_, _) => const OperationsHubPage()),
      GoRoute(path: '/movements', builder: (_, _) => const MovementsFeedPage()),
      GoRoute(path: '/alerts', builder: (_, _) => const AlertsPage()),
      GoRoute(path: '/projects', builder: (_, _) => const ProjectsPage()),
      GoRoute(path: '/movement-types', builder: (_, _) => const MovementTypesPage()),
      GoRoute(path: '/users', builder: (_, _) => const UsersPage()),
      GoRoute(path: '/audit', builder: (_, _) => const AuditPage()),
      GoRoute(path: '/assets/new', builder: (_, _) => const CreateAssetPage()),
      GoRoute(
        path: '/assets/:id',
        builder: (_, state) => AssetDetailPage(assetId: state.pathParameters['id']!),
        routes: [
          GoRoute(
            path: 'move/:type',
            builder: (_, state) => RegisterMovementPage(
              assetId: state.pathParameters['id']!,
              typeCode: state.pathParameters['type']!,
            ),
          ),
        ],
      ),
    ],
  );
});
