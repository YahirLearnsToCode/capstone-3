package org.yearup.controller;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import org.yearup.controllers.CategoriesController;
import org.yearup.repository.CategoryRepository;
import org.yearup.service.CategoryService;
import org.yearup.service.ProductService;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;

public class CategoriesControllerTest {

    @Test //practicing tests
    public void getByID_shouldReturn_404_WhenProductDoesntExist() {

        //making controller to test categories controller getByID method
        CategoryRepository categoryRepository = mock(CategoryRepository.class);
        CategoryService categoryService = new CategoryService(categoryRepository);
        ProductService productService = mock(ProductService.class);

        CategoriesController categoriesController = new CategoriesController(categoryService,productService);

        // temp status code
        int status = 0;

        try {
            categoriesController.getById(99999);
        } catch (ResponseStatusException e) {
             status = e.getStatusCode().value();
        }
        //passes test if its 404
        assertEquals(404, status, "Expecting 404 error for category not found");
    }
}
