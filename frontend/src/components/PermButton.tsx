import { usePermissionStore } from '@/store/permission';

interface PermButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  perm: string;
  children: React.ReactNode;
}

export function PermButton({ perm, children, ...props }: PermButtonProps) {
  const { hasButton } = usePermissionStore();
  if (!hasButton(perm)) return null;
  return <button {...props}>{children}</button>;
}

export function useHasPerm() {
  const { hasButton, hasMenu, hasPermission } = usePermissionStore();
  return { hasButton, hasMenu, hasPermission };
}
