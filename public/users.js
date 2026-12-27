const selectAll = document.getElementById('selectAll');
const checkboxes = Array.from(document.querySelectorAll('[name=ids]'));
const selectionButtons = document.querySelectorAll('[data-needs-selection]');

function refreshToolbar() {
  const selected = checkboxes.filter((box) => box.checked).length;
  selectAll.checked = selected === checkboxes.length;
  selectAll.indeterminate = selected > 0 && selected < checkboxes.length;
  selectionButtons.forEach((button) => { button.disabled = selected === 0; });
}

function toggleAll() {
  checkboxes.forEach((box) => { box.checked = selectAll.checked; });
  refreshToolbar();
}

selectAll.addEventListener('change', toggleAll);
checkboxes.forEach((box) => box.addEventListener('change', refreshToolbar));
// The browser may restore checked boxes when the user comes back to the page.
window.addEventListener('pageshow', refreshToolbar);

document.querySelectorAll('time').forEach((time) => {
  time.title = new Date(time.dateTime).toLocaleString();
});
document.querySelectorAll('[data-bs-toggle=tooltip]').forEach((el) => {
  bootstrap.Tooltip.getOrCreateInstance(el, { animation: false });
});
