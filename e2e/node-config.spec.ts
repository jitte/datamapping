import { test, expect, Page } from '@playwright/test'

// Interaction tests for node configuration: these cover the code paths that
// update nodes/edges through DataFlowContext (country popover on the node
// header and the node settings dialog).

// Initial project nodes are `pj_{projectId}_node_{n}`; the project id is
// assigned at runtime, so match on the suffix.
const node = (page: Page, n: number) =>
  page.locator(`.react-flow__node[data-id$="_node_${n}"]`)
const edge = (page: Page, from: number, to: number) =>
  page.locator(`.react-flow__edge[data-id$="_edge_${from}-${to}"]`)

async function setCountryFromHeader(page: Page, n: number, country: string) {
  // The country flag/globe button is the first button in the node header.
  await node(page, n).locator('button').first().click()
  await selectCountry(page, country)
}

// Pick a country in the open country popover, then wait for the popover to
// finish closing (it stays in the DOM during its fade-out animation).
async function selectCountry(page: Page, country: string) {
  await page.getByRole('option', { name: country }).click()
  await expect(page.locator('[data-radix-popper-content-wrapper]')).toHaveCount(0)
}

test.describe('node config', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(node(page, 1)).toBeVisible()
  })

  test('edge becomes crossborder when endpoints have different countries', async ({ page }) => {
    // Initial edges have no type yet (rendered as "default").
    await expect(edge(page, 1, 2)).not.toHaveClass(/react-flow__edge-crossborder/)

    await setCountryFromHeader(page, 1, 'Japan')
    await setCountryFromHeader(page, 2, 'United States')
    await expect(edge(page, 1, 2)).toHaveClass(/react-flow__edge-crossborder/)
    // An edge whose other endpoint has no country stays domestic.
    await expect(edge(page, 2, 3)).toHaveClass(/react-flow__edge-domestic/)

    await setCountryFromHeader(page, 2, 'Japan')
    await expect(edge(page, 1, 2)).toHaveClass(/react-flow__edge-domestic/)
  })

  test('saving the settings dialog updates the node name', async ({ page }) => {
    await expect(node(page, 2)).toContainText('No name')

    // The pencil button opens the node settings dialog.
    await node(page, 2).locator('button').nth(1).click()
    const dialog = page.getByRole('dialog', { name: 'Node Settings' })
    await expect(dialog).toBeVisible()
    await dialog.locator('#name').fill('Acme Corp')
    await dialog.getByRole('button', { name: 'Save Changes' }).click()

    await expect(dialog).toBeHidden()
    await expect(node(page, 2)).toContainText('Acme Corp')
  })

  test('country chosen in the settings dialog makes the edge crossborder', async ({ page }) => {
    await setCountryFromHeader(page, 1, 'Japan')

    await node(page, 2).locator('button').nth(1).click()
    const dialog = page.getByRole('dialog', { name: 'Node Settings' })
    await dialog.getByRole('button', { name: /n\/a/ }).click()
    await selectCountry(page, 'United States')
    await dialog.getByRole('button', { name: 'Save Changes' }).click()

    await expect(edge(page, 1, 2)).toHaveClass(/react-flow__edge-crossborder/)
  })

  test('Find menu selects the chosen node', async ({ page }) => {
    await node(page, 3).locator('button').nth(1).click()
    const dialog = page.getByRole('dialog', { name: 'Node Settings' })
    await dialog.locator('#name').fill('Cloud Vendor')
    await dialog.getByRole('button', { name: 'Save Changes' }).click()
    await expect(dialog).toBeHidden()
    // Clicking the pane clears the selection left by the dialog interaction.
    await page.locator('.react-flow__pane').click({ position: { x: 250, y: 600 } })
    await expect(node(page, 3)).not.toHaveClass(/\bselected\b/)
    // The Find menu lists nodes from the persisted store, which is written
    // 1 second after the last node/edge change.
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('data mapping') ?? ''))
      .toContain('Cloud Vendor')

    await page.getByRole('menuitem', { name: 'Find' }).click()
    await page.getByRole('menuitem', { name: 'New Project' }).hover()
    await page.getByRole('menuitem', { name: /Cloud Vendor/ }).click()

    await expect(node(page, 3)).toHaveClass(/\bselected\b/)
    await expect(node(page, 2)).not.toHaveClass(/\bselected\b/)
  })
})
