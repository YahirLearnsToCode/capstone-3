# Dave's Easy Shop

> An easy shop insipired by animal crossing utilizing what i learned using springboot and insomnia 

## My Experience With Springboot

Beginning this project I felt completely lost, from decyphering insomnia error messages, to writing java methods
to properly handle get, put, and post requests. It was a very slow start, trying to understand how just one piece works
and how each piece creates a domino effect through controller -> service -> and repository. Eventually I started actually coding something,
and through the more errors and failures I went through, each piece started to make more sense, for example why it is specific annotations are important/required, and which files to look through for 
specific error messages. In the end of it all, I completed Phases 1-3, skipped phase 4, and completed some on phase 5. I decided to end it there since i completed everything that was required
and started working on my front end where I used Claude Opus 5.6 to absolutely one shot this front end. This project felt easier than the last 2, but i still felt 
like i came out much more knowledgeable in not just Springboot but also learning patterns and doing detective work for debugging. I'm proud of the way this project came out and
I will use all that i've learned from each and every capstone as i advance through my career. 
---
## How To Run

1. Clone the repo
```
git clone https://github.com/YahirLearnsToCode/https://github.com/YahirLearnsToCode/capstone-3.git
```
2. Open `backend/database/create_database_easyshop.sql` in MySQL Workbench and run it
3. Open the project in IntelliJ and put your own MySQL username and password in `backend/src/main/resources/application.properties`
4. Run `ECommerceApplication.java`
5. In `frontend/capstone-client-easyshop`, open one of these in your browser from IntelliJ:
    - `index.html` for just the shop
    - `game.html` for the island game with the shop inside it

You can log in with `user`, `admin` or `george`. The password for all three is `password` as it states in the workbook.

---
## Annoying Bug

### Test Script Crashing

- **The problem:** After writing some lines of code, some tests in insomnia would crash (not fail) so the amount of tests would be reduced from 142 -> 128
- **What was causing it:** In my addProductToCart Method in ShoppingCartController. It asked me to return a ResponseEntity of Type Shopping Cart and i was returning a .build(). Unknowingly this only returns a response status not a ShoppingCart. This was hard to find because it was skipping the tests in insomnia rather than failing so i thought i was progressing.
- **How I fixed it:** I fixed it but simply replacing .build() with .body(cart) so it returns the status code and the actual ShoppingCart
---
## Screenshots

### The Shop

<img alt="Home Screen Image" height="350" src="images/easy_shop_menu.png" width="600"/>

### Dave's Island

<img alt="Home Screen Image" height="350" src="images/easy_shop_free_roam.png" width="600"/>

### Insomnia Results. (Completed Phases 1,2,3 & Partially 5)

<img alt="Insomnia request" height="350" src="images/Insomnia.png" width="600"/>

---
## Interesting but not so interesting Code

### Clearing Shopping Cart

```java
@Transactional
public ShoppingCart delete(int userId) {
   shoppingCartRepository.deleteByUserId(userId);
   return getByUserId(userId);
}
```
> This code snippet clears the shopping cart. The reason why im adding it as interesting code even though its really simple its because 
> it changed a way of thinking i previously had with smaller projects that didnt use a database. my original thought to clear the cart was to simply pull the cart, clear the list, and return the empty list. And then i got hit with errors. 
> the reason was because even though i can clear the list as i always did in previous project, i never actually modified what was stored in the database. it wasnt until i looked into the product services where i found how easily it's done properly.
---
## Future Improvements

- Completing All Phases 
- Have a Working Profile Button To Update an Existing Profile
- Add Some Dad Jokes
---

## Author

**[Yahir Bahena]**
[NYC App Dev] · [Section 6]