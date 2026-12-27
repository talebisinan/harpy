import "@harpy/ui/page";
import { mount } from "@harpy/harpy";
import { Badge, Card, Layout, Nav, Stack, Text } from "@harpy/ui";
import { groups, type Entry, type Option, type PartToStyle } from "harpy:examples";
import { applyTheme, SchemeSwitch, ThemeEditor } from "./theme.tsx";

/** Text in which `code` is marked as in Markdown. */
const Marked = ({ children }: { children: string }) => (
  <>{children.split("`").map((piece, index) => (index % 2 === 0 ? piece : <code>{piece}</code>))}</>
);

const Part = ({ part: { name, selector, states } }: { part: PartToStyle }) => (
  <tr>
    <th>{name}</th>
    <td><code>{selector}</code></td>
    <td>{states.map(([state, meaning]) => <div><code>{state}</code> <Text size="small" tone="muted">{meaning}</Text></div>)}</td>
  </tr>
);

const OptionRow = ({ option: { name, type, meaning, initially } }: { option: Option }) => (
  <tr>
    <th><code>{name}</code></th>
    <td><Marked>{meaning}</Marked>{initially !== "" && <Text size="small" tone="muted"> Default: <code>{initially}</code></Text>}</td>
    <td><code>{type}</code></td>
  </tr>
);

const Component = ({ entry: { id, title, summary, examples, parts, options } }: { entry: Entry }) => (
  <Card as="section" variant="panel" id={id} class="entry">
    <Stack gap="tiny">
      <h3>{title}</h3>
      <Text tone="muted"><Marked>{summary}</Marked></Text>
    </Stack>
    {examples.map(({ Example, code }) => (
      <Stack gap="medium">
        <div class="demo"><Example /></div>
        <details>
          <summary>Code</summary>
          <pre tabindex={0}><code>{code}</code></pre>
        </details>
      </Stack>
    ))}
    {options.length > 0 && (
      <details>
        <summary>What to set</summary>
        <div class="parts options" tabindex={0}>
          <table>
            <thead><tr><th>Option of {title}.Root</th><th>What it does</th><th>Type</th></tr></thead>
            <tbody>{options.map(option => <OptionRow option={option} />)}</tbody>
          </table>
        </div>
      </details>
    )}
    <details>
      <summary>What to style</summary>
      <div class="parts" tabindex={0}>
        <table>
          <thead><tr><th>Part</th><th>Selector</th><th>Attributes and variables</th></tr></thead>
          <tbody>{parts.map(part => <Part part={part} />)}</tbody>
        </table>
      </div>
    </details>
  </Card>
);

const Contents = () => (
  <Nav.Root aria-label="Components">
    <Nav.Item href="#theme">Theme</Nav.Item>
    {groups.map(({ name, entries }) => (
      <>
        <Nav.Heading>{name} <Badge variant="plain">{entries.length}</Badge></Nav.Heading>
        {entries.map(({ id, title }) => <Nav.Item href={`#${id}`}>{title}</Nav.Item>)}
      </>
    ))}
  </Nav.Root>
);

const Page = () => (
  <Layout.Root>
    <Layout.Sidebar as="header">
      <Stack gap="medium">
        <Text size="large" weight="bold" style="padding: 0 .75rem">Harpy components</Text>
        <SchemeSwitch />
        <div class="contents"><Contents /></div>
      </Stack>
    </Layout.Sidebar>
    <Layout.Main>
      <Stack gap="small">
        <h1>Every component in its default style</h1>
        <Text size="large">One import brings the style: <code>import "@harpy/ui/style.css"</code>. Leave it out, and the same components come without any.</Text>
        <Text tone="muted">Your own rules always win over it, whatever their selector. Most themes only set a few variables. To see yours here: <code>bun run showcase my-theme.css</code>. Agents read the same in <code>packages/ui/llms.txt</code>.</Text>
      </Stack>
      <section class="group entry" id="theme"><h2>Theme</h2><ThemeEditor /></section>
      {groups.map(({ name, entries }) => (
        <section class="group"><h2>{name}</h2>{entries.map(entry => <Component entry={entry} />)}</section>
      ))}
    </Layout.Main>
  </Layout.Root>
);

applyTheme();
mount(() => <Page />, document.body);
