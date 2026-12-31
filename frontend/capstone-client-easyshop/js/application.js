
function showLoginForm()
{
    templateBuilder.build('login-form', {}, 'login');
}

function hideModalForm()
{
    templateBuilder.clear('login');
}

function login()
{
    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    userService.login(username, password);
    hideModalForm()
}

function showRegisterForm()
{
    templateBuilder.build('register-form', {}, 'login');
}

function register()
{
    const username = document.getElementById("new-username").value.trim();
    const password = document.getElementById("new-password").value;
    const confirm = document.getElementById("confirm-password").value;
    const problem = document.getElementById("register-error");

    if(!username || !password)
    {
        problem.innerText = "Please fill in a username and password.";
        return;
    }
    if(password !== confirm)
    {
        problem.innerText = "The two passwords don't match.";
        return;
    }
    problem.innerText = "";

    userService.register(username, password, confirm)
        .then(() => {
            hideModalForm();
            templateBuilder.append("message", { message: `Welcome aboard, ${username}!` }, "errors");
            userService.login(username, password);
        })
        .catch(error => {
            problem.innerText = error.response
                ? "That didn't work. The username may already be taken."
                : "The shop can't be reached right now. Please try again.";
        });
}

function showImageDetailForm(product, imageUrl)
{
    const imageDetail = {
        name: product,
        imageUrl: imageUrl
    };

    templateBuilder.build('image-detail',imageDetail,'login')
}

function loadHome()
{
    // the filter controls start fresh each time Home loads, so clear the saved filters to match
    productService.clearCategoryFilter();
    productService.clearMinPriceFilter();
    productService.clearMaxPriceFilter();
    productService.clearSubcategoryFilter();

    // wait for the page to be in place before filling it
    templateBuilder.build('home', {}, 'main', () => {
        productService.search();
        categoryService.getAllCategories(loadCategories);
    });
}

function editProfile()
{
    profileService.loadProfile();
}

function saveProfile()
{
    const firstName = document.getElementById("firstName").value;
    const lastName = document.getElementById("lastName").value;
    const phone = document.getElementById("phone").value;
    const email = document.getElementById("email").value;
    const address = document.getElementById("address").value;
    const city = document.getElementById("city").value;
    const state = document.getElementById("state").value;
    const zip = document.getElementById("zip").value;

    const profile = {
        firstName,
        lastName,
        phone,
        email,
        address,
        city,
        state,
        zip
    };

    profileService.updateProfile(profile);
}

function showCart()
{
    cartService.loadCartPage();
}

function clearCart()
{
    cartService.clearCart();
    cartService.loadCartPage();
}

function setCategory(control)
{
    filterBar.slideChip();
    productService.addCategoryFilter(control.value);
    productService.search();
}

function setSubcategory(control)
{
    document.getElementById("color-display").innerText = control.value || "Any";
    productService.addSubcategoryFilter(control.value);
    productService.search();
}

function setMinPrice(control)
{
    // the two handles share one track, so they may meet but never cross
    const max = document.getElementById("max-price");
    control.value = Math.min(control.value, max.value);
    filterBar.showPrice();

    const value = control.value != 0 ? control.value : "";
    productService.addMinPriceFilter(value)
    searchSoon();
}

function setMaxPrice(control)
{
    const min = document.getElementById("min-price");
    control.value = Math.max(control.value, min.value);
    filterBar.showPrice();

    const value = control.value != 1500 ? control.value : "";
    productService.addMaxPriceFilter(value)
    searchSoon();
}

// while a price handle is moving, wait for a short pause instead of searching at every step
let searchTimer;
function searchSoon()
{
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => productService.search(), 160);
}

function clearFilters()
{
    clearTimeout(searchTimer);
    filterBar.reset();

    productService.clearCategoryFilter();
    productService.clearMinPriceFilter();
    productService.clearMaxPriceFilter();
    productService.clearSubcategoryFilter();
    productService.search();
}

function closeError(control)
{
    setTimeout(() => {
        control.click();
    },3000);
}

document.addEventListener('DOMContentLoaded', () => {

    loadHome();
});
