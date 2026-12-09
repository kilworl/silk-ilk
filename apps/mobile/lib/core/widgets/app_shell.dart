import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';

/// Navegación inferior con íconos Lucide y acento visual en el escáner QR.
class AppShell extends StatelessWidget {
  const AppShell({required this.location, required this.child, super.key});

  final String location;
  final Widget child;

  static const _tabs = ['/', '/assets', '/scan', '/sync', '/more'];

  int get _index {
    if (location == '/') return 0;
    final i = _tabs.indexWhere((t) => t != '/' && location.startsWith(t));
    return i < 0 ? 0 : i;
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: child,
    bottomNavigationBar: Container(
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: SilkColors.border.withValues(alpha: 0.7))),
        boxShadow: [
          BoxShadow(color: Colors.black.withValues(alpha: 0.04), blurRadius: 16, offset: const Offset(0, -4)),
        ],
      ),
      child: NavigationBar(
        backgroundColor: Colors.white,
        elevation: 0,
        indicatorColor: SilkColors.primary.withValues(alpha: 0.12),
        selectedIndex: _index,
        onDestinationSelected: (i) {
          if (_tabs[i] == '/scan') {
            context.push('/scan');
          } else {
            context.go(_tabs[i]);
          }
        },
        destinations: const [
          NavigationDestination(
            icon: Icon(LucideIcons.house),
            selectedIcon: Icon(LucideIcons.house, color: SilkColors.primary),
            label: 'Inicio',
          ),
          NavigationDestination(
            icon: Icon(LucideIcons.boxes),
            selectedIcon: Icon(LucideIcons.boxes, color: SilkColors.primary),
            label: 'Activos',
          ),
          NavigationDestination(
            icon: Icon(LucideIcons.scanLine, color: SilkColors.primary),
            selectedIcon: Icon(LucideIcons.scanLine, color: SilkColors.primary),
            label: 'Escanear',
          ),
          NavigationDestination(
            icon: Icon(LucideIcons.refreshCw),
            selectedIcon: Icon(LucideIcons.refreshCw, color: SilkColors.primary),
            label: 'Sincronizar',
          ),
          NavigationDestination(
            icon: Icon(LucideIcons.ellipsis),
            selectedIcon: Icon(LucideIcons.ellipsis, color: SilkColors.primary),
            label: 'Más',
          ),
        ],
      ),
    ),
  );
}
