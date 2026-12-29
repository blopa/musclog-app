import { NavBarBox, type NavBarFrameProps } from 'platework/src/components/NavBar';

export function FlatNavBarFrame(props: NavBarFrameProps) {
  return <NavBarBox {...props} rowPadding="px-4" />;
}
