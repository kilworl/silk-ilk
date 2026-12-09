import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// Navegación inferior: Inicio, Activos, Escanear, Sincronizar, Más.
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
    bottomNavigationBar: NavigationBar(
      selectedIndex: _index,
      onDestinationSelected: (i) {
        // El escáner abre a pantalla completa (fuera de la barra), igual que en el mockup.
        if (_tabs[i] == '/scan') {
          context.push('/scan');
        } else {
          context.go(_tabs[i]);
        }
      },
      destinations: const [
        NavigationDestination(
          icon: Icon(Icons.home_outlined),
          selectedIcon: Icon(Icons.home),
          label: 'Inicio',
        ),
        NavigationDestination(
          icon: Icon(Icons.inventory_2_outlined),
          selectedIcon: Icon(Icons.inventory_2),
          label: 'Activos',
        ),
        NavigationDestination(icon: Icon(Icons.qr_code_scanner), label: 'Escanear'),
        NavigationDestination(icon: Icon(Icons.sync), label: 'Sincronizar'),
        NavigationDestination(icon: Icon(Icons.more_horiz), label: 'Más'),
      ],
    ),
  );
}
