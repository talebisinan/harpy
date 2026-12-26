import { NavigationMenu } from "@harpy/ui";

export default () => (
  <NavigationMenu.Root>
    <NavigationMenu.List>
      <NavigationMenu.Item value="products">
        <NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
        <NavigationMenu.Content>
          <NavigationMenu.Link href="#boats">Boats</NavigationMenu.Link>
          <NavigationMenu.Link href="#sails">Sails</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
      <NavigationMenu.Item value="company">
        <NavigationMenu.Trigger>Company</NavigationMenu.Trigger>
        <NavigationMenu.Content>
          <NavigationMenu.Link href="#team">Team</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
      <NavigationMenu.Item value="prices">
        <NavigationMenu.Link href="#prices" current>Prices</NavigationMenu.Link>
      </NavigationMenu.Item>
    </NavigationMenu.List>
  </NavigationMenu.Root>
);
