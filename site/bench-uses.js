const useSection = document.querySelector('#bench-uses');
const useTabs = [...useSection.querySelectorAll('[role="tab"]')];

function selectUse(selectedTab) {
  for (const tab of useTabs) {
    const selected = tab === selectedTab;
    tab.setAttribute('aria-selected', selected);
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
  }
}

useTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectUse(tab));
  tab.addEventListener('keydown', (event) => {
    const nextIndex = {
      ArrowLeft: (index - 1 + useTabs.length) % useTabs.length,
      ArrowRight: (index + 1) % useTabs.length,
      Home: 0,
      End: useTabs.length - 1,
    }[event.key];

    if (nextIndex === undefined) return;
    event.preventDefault();
    selectUse(useTabs[nextIndex]);
    useTabs[nextIndex].focus();
  });
});
