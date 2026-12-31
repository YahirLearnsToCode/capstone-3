// The filter bar above the products: how it moves and what it says.
const filterBar = {

    // the highlight slides to the chosen category
    slideChip()
    {
        const chosen = document.querySelector("#category-chips input:checked");
        const slide = document.getElementById("chip-slide");
        if(!chosen || !slide) return;

        const chip = chosen.parentElement;
        slide.style.width = `${chip.offsetWidth}px`;
        slide.style.height = `${chip.offsetHeight}px`;
        slide.style.transform = `translate(${chip.offsetLeft}px, ${chip.offsetTop}px)`;
    },

    // the price words and the colored part of the track
    showPrice()
    {
        const min = document.getElementById("min-price");
        const max = document.getElementById("max-price");
        const track = document.getElementById("price-slider");

        document.getElementById("min-price-display").innerText = min.value;
        document.getElementById("max-price-display").innerText = max.value == 1500 ? "1500+" : max.value;
        track.style.setProperty("--from", min.value / 1500);
        track.style.setProperty("--to", max.value / 1500);

        // when both handles sit at the far right, keep the lower one on top so it can still be moved
        min.style.zIndex = min.value > 750 ? 3 : 1;
    },

    reset()
    {
        document.querySelector("#category-chips input[value='0']").checked = true;
        document.querySelector(".dots input[value='']").checked = true;
        document.getElementById("color-display").innerText = "Any";
        document.getElementById("min-price").value = 0;
        document.getElementById("max-price").value = 1500;
        this.showPrice();
        this.slideChip();
    },

    // where every product is now, so it can glide from there to its new place
    remember()
    {
        const places = new Map();
        document.querySelectorAll("#content .product").forEach(card => {
            places.set(card.dataset.id, { box: card.getBoundingClientRect(), photo: card.querySelector(".photo img") });
        });
        return places;
    },

    settle(before, count)
    {
        const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        let fresh = 0;

        document.querySelectorAll("#content .product").forEach(card => {
            const old = before.get(card.dataset.id);
            const photo = card.querySelector(".photo img");

            // keep the photo that is already loaded, so it doesn't flicker
            if(old && photo && old.photo && old.photo.src === photo.src) photo.replaceWith(old.photo);
            if(still) return;

            const box = card.getBoundingClientRect();
            if(box.top > innerHeight + 200) return;

            if(old)
            {
                const x = old.box.left - box.left, y = old.box.top - box.top;
                if(x || y) card.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2, .9, .25, 1)" });
            }
            else
            {
                card.animate([{ opacity: 0, transform: "translateY(18px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: Math.min(fresh++, 10) * 25, easing: "ease-out", fill: "backwards" });
            }
        });

        this.showCount(count);
    },

    showCount(count)
    {
        const words = document.getElementById("filter-count");
        if(!words) return;

        words.innerText = count === 0 ? "Nothing like that aboard" : count === 1 ? "1 treasure found" : `${count} treasures found`;
        document.getElementById("filter-clear").hidden = productService.filter.queryString() === "";
        if(count === 0)
        {
            document.getElementById("content").innerHTML = '<div class="no-products"><h3>Nothing like that aboard</h3><p>Try a wider price range or another color.</p><button type="button" class="btn btn-primary" onclick="clearFilters()">Clear filters</button></div>';
        }
    }
};

function loadCategories(categories)
{
    const chips = document.getElementById('category-chips');
    if(!chips) return;

    categories.forEach(c => {
        const chip = document.createElement('label');
        chip.className = 'chip';

        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'category';
        input.value = c.categoryId;
        input.onchange = () => setCategory(input);

        const words = document.createElement('span');
        words.innerText = c.name;

        chip.append(input, words);
        chips.appendChild(chip);
    });

    filterBar.slideChip();
    document.fonts.ready.then(() => filterBar.slideChip());
}

window.addEventListener('resize', () => filterBar.slideChip());
