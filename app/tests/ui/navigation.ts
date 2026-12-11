export function useRouter() {
  return {
    push: (path: string) => document.body.setAttribute("data-navigation", path),
    refresh: () => {},
  };
}
