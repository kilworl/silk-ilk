import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../data/admin_security_repository.dart';

/// Gestión de usuarios, roles, estado activo y permisos granulares (solo admin).
class UsersPage extends ConsumerStatefulWidget {
  const UsersPage({super.key});

  @override
  ConsumerState<UsersPage> createState() => _UsersPageState();
}

class _UsersPageState extends ConsumerState<UsersPage> {
  final TextEditingController _searchController = TextEditingController();

  List<AdminUser> _users = const <AdminUser>[];
  PermissionCatalog? _catalog;
  String? _roleFilter;
  String _searchQuery = '';
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final repo = ref.read(adminSecurityRepositoryProvider);
      final results = await Future.wait<Object>([
        repo.listUsers(includeInactive: true),
        repo.getPermissionCatalog(),
      ]);
      if (!mounted) return;
      setState(() {
        _users = results[0] as List<AdminUser>;
        _catalog = results[1] as PermissionCatalog;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = humanizeError(error);
        _loading = false;
      });
    }
  }

  List<AdminUser> get _filteredUsers {
    final query = _searchQuery.trim().toLowerCase();
    return _users.where((user) {
      if (_roleFilter != null && user.role != _roleFilter) return false;
      if (query.isEmpty) return true;
      return user.name.toLowerCase().contains(query) ||
          user.email.toLowerCase().contains(query) ||
          adminRoleLabel(user.role).toLowerCase().contains(query);
    }).toList();
  }

  Future<void> _openCreateUserSheet() async {
    final created = await showModalBottomSheet<AdminUser>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: SilkColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (sheetContext) => _CreateUserSheet(
        onSubmit: ({required name, required email, required role, required password}) =>
            ref.read(adminSecurityRepositoryProvider).createUser(
              name: name,
              email: email,
              role: role,
              password: password,
            ),
      ),
    );
    if (created != null && mounted) {
      _showSnack('Usuario ${created.name} creado.');
      unawaited(_load());
    }
  }

  Future<void> _openEditUserSheet(AdminUser user) async {
    final catalog = _catalog;
    if (catalog == null) return;
    final currentUserId = ref.read(authControllerProvider).value?.user.id;
    final isSelf = currentUserId == user.id;

    final updated = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: SilkColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (sheetContext) => _EditUserSheet(
        user: user,
        catalog: catalog,
        isSelf: isSelf,
        repo: ref.read(adminSecurityRepositoryProvider),
      ),
    );
    if (updated == true && mounted) {
      if (isSelf) {
        ref.invalidate(myPermissionsProvider);
      }
      _showSnack('Cambios guardados para ${user.name}.');
      unawaited(_load());
    }
  }

  void _showSnack(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), behavior: SnackBarBehavior.floating),
    );
  }

  @override
  Widget build(BuildContext context) {
    final visibleUsers = _filteredUsers;
    final currentUserId = ref.watch(authControllerProvider).value?.user.id;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Usuarios y permisos'),
        actions: [
          IconButton(
            tooltip: 'Actualizar',
            icon: const Icon(LucideIcons.refreshCw, size: 20),
            onPressed: _loading ? null : () => unawaited(_load()),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _openCreateUserSheet,
        backgroundColor: SilkColors.primary,
        foregroundColor: Colors.white,
        icon: const Icon(LucideIcons.userPlus, size: 20),
        label: const Text('Nuevo usuario'),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading && _users.isEmpty
            ? const Center(child: CircularProgressIndicator())
            : _error != null && _users.isEmpty
            ? _UsersErrorState(message: _error!, onRetry: () => unawaited(_load()))
            : ListView(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 96),
                children: [
                  _RoleSummaryStrip(
                    users: _users,
                    selectedRole: _roleFilter,
                    onSelectRole: (role) => setState(() => _roleFilter = role),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _searchController,
                    onChanged: (value) => setState(() => _searchQuery = value),
                    decoration: InputDecoration(
                      hintText: 'Buscar por nombre o correo…',
                      prefixIcon: const Icon(LucideIcons.search, size: 18, color: SilkColors.muted),
                      suffixIcon: _searchQuery.isEmpty
                          ? null
                          : IconButton(
                              icon: const Icon(LucideIcons.x, size: 18),
                              onPressed: () {
                                _searchController.clear();
                                setState(() => _searchQuery = '');
                              },
                            ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    child: Text(
                      '${visibleUsers.length} ${visibleUsers.length == 1 ? 'cuenta' : 'cuentas'} · Toca un usuario para editar rol, estado y permisos',
                      style: const TextStyle(fontSize: 12, color: SilkColors.muted),
                    ),
                  ),
                  const SizedBox(height: 10),
                  if (visibleUsers.isEmpty)
                    const SilkCard(
                      child: Padding(
                        padding: EdgeInsets.symmetric(vertical: 24),
                        child: Column(
                          children: [
                            Icon(LucideIcons.users, size: 32, color: SilkColors.muted),
                            SizedBox(height: 8),
                            Text(
                              'No encontramos usuarios con ese filtro.',
                              style: TextStyle(color: SilkColors.muted, fontWeight: FontWeight.w500),
                            ),
                          ],
                        ),
                      ),
                    )
                  else
                    for (final user in visibleUsers) ...[
                      _UserCard(
                        user: user,
                        isSelf: user.id == currentUserId,
                        onTap: () => unawaited(_openEditUserSheet(user)),
                      ),
                      const SizedBox(height: 10),
                    ],
                ],
              ),
      ),
    );
  }
}

class _RoleSummaryStrip extends StatelessWidget {
  const _RoleSummaryStrip({
    required this.users,
    required this.selectedRole,
    required this.onSelectRole,
  });

  final List<AdminUser> users;
  final String? selectedRole;
  final ValueChanged<String?> onSelectRole;

  @override
  Widget build(BuildContext context) {
    final counts = <String, int>{for (final r in kAdminRoles) r: 0};
    for (final u in users) {
      counts[u.role] = (counts[u.role] ?? 0) + 1;
    }

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: ChoiceChip(
              label: Text('Todos (${users.length})'),
              selected: selectedRole == null,
              onSelected: (_) => onSelectRole(null),
            ),
          ),
          for (final role in kAdminRoles)
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: ChoiceChip(
                avatar: Icon(_roleIcon(role), size: 15, color: _roleColor(role)),
                label: Text('${adminRoleLabel(role)} (${counts[role] ?? 0})'),
                selected: selectedRole == role,
                onSelected: (_) => onSelectRole(selectedRole == role ? null : role),
              ),
            ),
        ],
      ),
    );
  }
}

class _UserCard extends StatelessWidget {
  const _UserCard({
    required this.user,
    required this.isSelf,
    required this.onTap,
  });

  final AdminUser user;
  final bool isSelf;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final roleColor = _roleColor(user.role);
    final initial = user.name.isNotEmpty ? user.name[0].toUpperCase() : '?';

    return SilkCard(
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 22,
                backgroundColor: roleColor.withValues(alpha: 0.14),
                child: Text(
                  initial,
                  style: TextStyle(color: roleColor, fontWeight: FontWeight.w800, fontSize: 17),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            user.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
                              color: SilkColors.ink,
                            ),
                          ),
                        ),
                        if (isSelf) ...[
                          const SizedBox(width: 6),
                          const _PillBadge(
                            label: 'Tú',
                            color: SilkColors.primary,
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      user.email,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 13, color: SilkColors.muted),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              _PillBadge(
                label: user.active ? 'Activo' : 'Inactivo',
                color: user.active ? SilkColors.success : SilkColors.muted,
              ),
            ],
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              _PillBadge(
                icon: _roleIcon(user.role),
                label: adminRoleLabel(user.role),
                color: roleColor,
              ),
              _PillBadge(
                icon: LucideIcons.keyRound,
                label: '${user.permissions.length} permisos',
                color: SilkColors.ink,
              ),
              if (user.customPermissions)
                const _PillBadge(
                  icon: LucideIcons.slidersHorizontal,
                  label: 'Personalizados',
                  color: SilkColors.warning,
                ),
            ],
          ),
        ],
      ),
    );
  }
}

class _CreateUserSheet extends StatefulWidget {
  const _CreateUserSheet({required this.onSubmit});

  final Future<AdminUser> Function({
    required String name,
    required String email,
    required String role,
    required String password,
  })
  onSubmit;

  @override
  State<_CreateUserSheet> createState() => _CreateUserSheetState();
}

class _CreateUserSheetState extends State<_CreateUserSheet> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();

  String _role = 'campo';
  bool _obscurePassword = true;
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final created = await widget.onSubmit(
        name: _nameController.text,
        email: _emailController.text,
        role: _role,
        password: _passwordController.text,
      );
      if (!mounted) return;
      Navigator.of(context).pop(created);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = humanizeError(error);
        _submitting = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 12, 20, 20 + bottomInset),
      child: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: 44,
                  height: 4,
                  decoration: BoxDecoration(
                    color: SilkColors.border,
                    borderRadius: BorderRadius.circular(999),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              const Text(
                'Nuevo usuario',
                style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: SilkColors.ink),
              ),
              const SizedBox(height: 4),
              const Text(
                'Crea una cuenta con rol inicial. Luego podrás ajustar permisos específicos.',
                style: TextStyle(fontSize: 13, color: SilkColors.muted),
              ),
              const SizedBox(height: 16),
              if (_error != null) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: SilkColors.danger.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    _error!,
                    style: const TextStyle(color: SilkColors.danger, fontSize: 13, fontWeight: FontWeight.w600),
                  ),
                ),
                const SizedBox(height: 12),
              ],
              TextFormField(
                controller: _nameController,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(
                  labelText: 'Nombre completo',
                  prefixIcon: Icon(LucideIcons.user, size: 18),
                ),
                validator: (value) {
                  if (value == null || value.trim().length < 3) {
                    return 'Escribe al menos 3 caracteres.';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _emailController,
                keyboardType: TextInputType.emailAddress,
                autocorrect: false,
                decoration: const InputDecoration(
                  labelText: 'Correo electrónico',
                  prefixIcon: Icon(LucideIcons.mail, size: 18),
                ),
                validator: (value) {
                  final text = value?.trim() ?? '';
                  if (!text.contains('@') || !text.contains('.')) {
                    return 'Ingresa un correo válido.';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _passwordController,
                obscureText: _obscurePassword,
                decoration: InputDecoration(
                  labelText: 'Contraseña inicial',
                  prefixIcon: const Icon(LucideIcons.lock, size: 18),
                  suffixIcon: IconButton(
                    icon: Icon(_obscurePassword ? LucideIcons.eye : LucideIcons.eyeOff, size: 18),
                    onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                  ),
                ),
                validator: (value) {
                  if (value == null || value.length < 8) {
                    return 'Mínimo 8 caracteres.';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 14),
              const Text(
                'Rol inicial',
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: SilkColors.ink),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final role in kAdminRoles)
                    ChoiceChip(
                      avatar: Icon(_roleIcon(role), size: 15, color: _roleColor(role)),
                      label: Text(adminRoleLabel(role)),
                      selected: _role == role,
                      onSelected: (_) => setState(() => _role = role),
                    ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                adminRoleDescription(_role),
                style: const TextStyle(fontSize: 12, color: SilkColors.muted),
              ),
              const SizedBox(height: 20),
              FilledButton(
                onPressed: _submitting ? null : () => unawaited(_save()),
                child: _submitting
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                      )
                    : const Text('Crear usuario'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _EditUserSheet extends StatefulWidget {
  const _EditUserSheet({
    required this.user,
    required this.catalog,
    required this.isSelf,
    required this.repo,
  });

  final AdminUser user;
  final PermissionCatalog catalog;
  final bool isSelf;
  final AdminSecurityRepository repo;

  @override
  State<_EditUserSheet> createState() => _EditUserSheetState();
}

class _EditUserSheetState extends State<_EditUserSheet> {
  late String _role;
  late bool _active;
  late Set<String> _selectedPermissions;
  bool _restoreRoleDefaults = false;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _role = widget.user.role;
    _active = widget.user.active;
    _selectedPermissions = Set<String>.from(widget.user.permissions);
  }

  bool get _differsFromRoleDefaults {
    final defaults = widget.catalog.defaultsForRole(_role).toSet();
    return _selectedPermissions.length != defaults.length ||
        !_selectedPermissions.containsAll(defaults);
  }

  void _onRoleChanged(String nextRole) {
    if (widget.isSelf && nextRole != widget.user.role) return;
    setState(() {
      _role = nextRole;
      if (!widget.user.customPermissions || _restoreRoleDefaults) {
        _selectedPermissions = widget.catalog.defaultsForRole(nextRole).toSet();
      }
    });
  }

  void _togglePermission(String key) {
    if (widget.isSelf && key == 'user:manage' && _selectedPermissions.contains(key)) {
      setState(() => _error = 'No puedes quitarte a ti mismo el permiso de gestionar usuarios.');
      return;
    }
    setState(() {
      _error = null;
      _restoreRoleDefaults = false;
      if (_selectedPermissions.contains(key)) {
        _selectedPermissions.remove(key);
      } else {
        _selectedPermissions.add(key);
      }
    });
  }

  void _toggleModule(List<PermissionDefinition> items) {
    final keys = items.map((e) => e.key).toList();
    final allEnabled = keys.every(_selectedPermissions.contains);
    setState(() {
      _error = null;
      _restoreRoleDefaults = false;
      if (allEnabled) {
        for (final key in keys) {
          if (widget.isSelf && key == 'user:manage') continue;
          _selectedPermissions.remove(key);
        }
      } else {
        _selectedPermissions.addAll(keys);
      }
    });
  }

  void _applyRoleTemplate() {
    setState(() {
      _error = null;
      _restoreRoleDefaults = true;
      _selectedPermissions = widget.catalog.defaultsForRole(_role).toSet();
    });
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final roleChanged = _role != widget.user.role;
      final activeChanged = _active != widget.user.active;
      if (roleChanged || activeChanged) {
        await widget.repo.updateUser(
          widget.user.id,
          role: roleChanged ? _role : null,
          active: activeChanged ? _active : null,
        );
      }

      final initialSet = widget.user.permissions.toSet();
      final permissionsChanged =
          _restoreRoleDefaults ||
          _selectedPermissions.length != initialSet.length ||
          !_selectedPermissions.containsAll(initialSet);

      if (permissionsChanged || (roleChanged && !_differsFromRoleDefaults)) {
        final payload = (_restoreRoleDefaults || !_differsFromRoleDefaults)
            ? null
            : _selectedPermissions.toList();
        await widget.repo.updateUserPermissions(widget.user.id, payload);
      }

      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = humanizeError(error);
        _saving = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final groups = widget.catalog.groupedByModule.entries.toList();
    final maxHeight = MediaQuery.sizeOf(context).height * 0.9;

    return SizedBox(
      height: maxHeight,
      child: Column(
        children: [
          const SizedBox(height: 10),
          Container(
            width: 44,
            height: 4,
            decoration: BoxDecoration(
              color: SilkColors.border,
              borderRadius: BorderRadius.circular(999),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 10),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        widget.user.name,
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w800,
                          color: SilkColors.ink,
                        ),
                      ),
                      Text(
                        widget.user.email,
                        style: const TextStyle(fontSize: 13, color: SilkColors.muted),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(LucideIcons.x, size: 20),
                  onPressed: () => Navigator.of(context).pop(false),
                ),
              ],
            ),
          ),
          const Divider(height: 1),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 20),
              children: [
                if (_error != null) ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: SilkColors.danger.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      _error!,
                      style: const TextStyle(
                        color: SilkColors.danger,
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                ],
                const Text(
                  'Rol base',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: SilkColors.ink),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final role in kAdminRoles)
                      ChoiceChip(
                        avatar: Icon(_roleIcon(role), size: 15, color: _roleColor(role)),
                        label: Text(adminRoleLabel(role)),
                        selected: _role == role,
                        onSelected: widget.isSelf ? null : (_) => _onRoleChanged(role),
                      ),
                  ],
                ),
                if (widget.isSelf)
                  const Padding(
                    padding: EdgeInsets.only(top: 6),
                    child: Text(
                      'No puedes cambiar tu propio rol ni desactivar tu cuenta.',
                      style: TextStyle(fontSize: 12, color: SilkColors.muted),
                    ),
                  ),
                const SizedBox(height: 12),
                Container(
                  decoration: BoxDecoration(
                    color: SilkColors.background,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: SilkColors.border),
                  ),
                  child: SwitchListTile(
                    title: const Text(
                      'Cuenta activa',
                      style: TextStyle(fontWeight: FontWeight.w600, fontSize: 15),
                    ),
                    subtitle: Text(
                      _active
                          ? 'Puede iniciar sesión y operar según sus permisos.'
                          : 'Acceso bloqueado hasta reactivar la cuenta.',
                      style: const TextStyle(fontSize: 12, color: SilkColors.muted),
                    ),
                    value: _active,
                    onChanged: widget.isSelf ? null : (value) => setState(() => _active = value),
                  ),
                ),
                const SizedBox(height: 18),
                Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Permisos granulares',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          color: SilkColors.ink,
                        ),
                      ),
                    ),
                    Text(
                      '${_selectedPermissions.length}/${widget.catalog.permissions.length}',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: SilkColors.primary,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  'Parte de la plantilla de ${adminRoleLabel(_role)}. Los cambios aplican sin cerrar su sesión.',
                  style: const TextStyle(fontSize: 12, color: SilkColors.muted),
                ),
                const SizedBox(height: 12),
                for (final group in groups) ...[
                  _PermissionModuleCard(
                    module: group.key,
                    items: group.value,
                    selected: _selectedPermissions,
                    onTogglePermission: _togglePermission,
                    onToggleModule: () => _toggleModule(group.value),
                  ),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
          const Divider(height: 1),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (_differsFromRoleDefaults || widget.user.customPermissions) ...[
                  OutlinedButton.icon(
                    onPressed: _saving ? null : _applyRoleTemplate,
                    icon: const Icon(LucideIcons.rotateCcw, size: 16),
                    label: Text('Usar plantilla de ${adminRoleLabel(_role)}'),
                  ),
                  const SizedBox(height: 8),
                ],
                FilledButton(
                  onPressed: _saving ? null : () => unawaited(_save()),
                  child: _saving
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                        )
                      : const Text('Guardar cambios'),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _PermissionModuleCard extends StatelessWidget {
  const _PermissionModuleCard({
    required this.module,
    required this.items,
    required this.selected,
    required this.onTogglePermission,
    required this.onToggleModule,
  });

  final String module;
  final List<PermissionDefinition> items;
  final Set<String> selected;
  final ValueChanged<String> onTogglePermission;
  final VoidCallback onToggleModule;

  @override
  Widget build(BuildContext context) {
    final enabledCount = items.where((item) => selected.contains(item.key)).length;
    final allEnabled = enabledCount == items.length;

    return Container(
      decoration: BoxDecoration(
        color: SilkColors.background,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: SilkColors.border),
      ),
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 10, 10, 4),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    module,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w800,
                      color: SilkColors.ink,
                    ),
                  ),
                ),
                TextButton(
                  onPressed: onToggleModule,
                  style: TextButton.styleFrom(
                    visualDensity: VisualDensity.compact,
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  ),
                  child: Text(
                    '${allEnabled ? 'Quitar todo' : 'Dar todo'} · $enabledCount/${items.length}',
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
          ),
          for (final item in items)
            SwitchListTile(
              dense: true,
              title: Text(
                item.label,
                style: const TextStyle(fontSize: 13, color: SilkColors.ink),
              ),
              value: selected.contains(item.key),
              onChanged: (_) => onTogglePermission(item.key),
            ),
        ],
      ),
    );
  }
}

class _UsersErrorState extends StatelessWidget {
  const _UsersErrorState({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.all(20),
    children: [
      SilkCard(
        child: Column(
          children: [
            const Icon(LucideIcons.shieldAlert, size: 36, color: SilkColors.danger),
            const SizedBox(height: 10),
            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(color: SilkColors.ink, fontSize: 14),
            ),
            const SizedBox(height: 14),
            FilledButton.icon(
              onPressed: onRetry,
              icon: const Icon(LucideIcons.refreshCw, size: 18),
              label: const Text('Reintentar'),
            ),
          ],
        ),
      ),
    ],
  );
}

class _PillBadge extends StatelessWidget {
  const _PillBadge({
    required this.label,
    required this.color,
    this.icon,
  });

  final String label;
  final Color color;
  final IconData? icon;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
    decoration: BoxDecoration(
      color: color.withValues(alpha: 0.1),
      borderRadius: BorderRadius.circular(999),
      border: Border.all(color: color.withValues(alpha: 0.25)),
    ),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (icon != null) ...[
          Icon(icon, size: 13, color: color),
          const SizedBox(width: 5),
        ],
        Text(
          label,
          style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: color),
        ),
      ],
    ),
  );
}

Color _roleColor(String role) => switch (role) {
  'admin' => const Color(0xFF7C3AED),
  'bodega' => SilkColors.primary,
  'campo' => SilkColors.orange,
  'cliente' => const Color(0xFF0D9488),
  _ => SilkColors.muted,
};

IconData _roleIcon(String role) => switch (role) {
  'admin' => LucideIcons.shield,
  'bodega' => LucideIcons.warehouse,
  'campo' => LucideIcons.hardHat,
  'cliente' => LucideIcons.building2,
  _ => LucideIcons.user,
};
