package com.kitchen.backend;

import tools.jackson.databind.ObjectMapper;
import com.kitchen.backend.dto.CategoryRequest;
import com.kitchen.backend.dto.ItemRequest;
import com.kitchen.backend.dto.LoginRequest;
import com.kitchen.backend.dto.SignupRequest;
import com.kitchen.backend.dto.VerifyOtpRequest;
import com.kitchen.backend.entity.Otp;
import com.kitchen.backend.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:testdb;DB_CLOSE_DELAY=-1;MODE=MySQL;NON_KEYWORDS=KEY,VALUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect"
})
class BackendApplicationTests {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private ObjectMapper objectMapper;

	@org.springframework.test.context.bean.override.mockito.MockitoBean
	private org.springframework.mail.javamail.JavaMailSender mailSender;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private TokensRepository tokensRepository;

	@Autowired
	private OtpRepository otpRepository;

	@Autowired
	private InventoryCategoryRepository categoryRepository;

	@Autowired
	private InventoryItemRepository itemRepository;

	@Autowired
	private IncomingInventoryRepository incomingInventoryRepository;

	@Autowired
	private OutGoingInventoryRepository outGoingInventoryRepository;

	@Autowired
	private DeliveryAppRepository deliveryAppRepository;

	@Autowired
	private FoodCategoryRepository foodCategoryRepository;

	@Autowired
	private FoodItemRepository foodItemRepository;

	@Autowired
	private MenuCategoryLinkageRepository menuCategoryLinkageRepository;

	@Autowired
	private FoodItemVariantRepository foodItemVariantRepository;

	@Autowired
	private LinkFoodItemInventoryRepository linkFoodItemInventoryRepository;

	@Autowired
	private LinkFoodItemVariantInventoryRepository linkFoodItemVariantInventoryRepository;

	@Autowired
	private ConditionMarkupRepository conditionMarkupRepository;

	@Autowired
	private CompetitorPriceRepository competitorPriceRepository;

	@BeforeEach
	void setUp() {
		// Clean up database tables in order of dependencies
		linkFoodItemVariantInventoryRepository.deleteAll();
		linkFoodItemInventoryRepository.deleteAll();
		foodItemVariantRepository.deleteAll();
		conditionMarkupRepository.deleteAll();
		competitorPriceRepository.deleteAll();
		menuCategoryLinkageRepository.deleteAll();
		foodItemRepository.deleteAll();
		foodCategoryRepository.deleteAll();
		incomingInventoryRepository.deleteAll();
		outGoingInventoryRepository.deleteAll();
		itemRepository.deleteAll();
		categoryRepository.deleteAll();
		tokensRepository.deleteAll();
		userRepository.deleteAll();
		otpRepository.deleteAll();
		deliveryAppRepository.deleteAll();
	}

	@Test
	void testEndToEndAdminAndInventoryWorkflow() throws Exception {
		// 1. Sign up as admin (POST /api/admin/public/signup)
		SignupRequest signupRequest = new SignupRequest("Jeshwanth", "Male", "20/05/2003", "annamalajeshwanth@gmail.com");
		
		mockMvc.perform(post("/api/admin/public/signup")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(signupRequest)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("admin created successfully")));

		// 2. Initiate Login (POST /api/admin/login)
		LoginRequest loginRequest = new LoginRequest("annamalajeshwanth@gmail.com");

		mockMvc.perform(post("/api/admin/login")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(loginRequest)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("OTP sent successfully")));

		// Retrieve OTP directly from database for verification
		Otp latestOtp = otpRepository.findFirstByTargetValueAndOtpTypeOrderByCreatedAtDesc(
				"annamalajeshwanth@gmail.com", "EMAIL_LOGIN"
		).orElseThrow(() -> new AssertionError("OTP not generated in database"));

		String code = latestOtp.getOtpCode();

		// 3. Verify OTP (POST /api/admin/login/verify)
		VerifyOtpRequest verifyRequest = new VerifyOtpRequest("annamalajeshwanth@gmail.com", code);

		MvcResult mvcResult = mockMvc.perform(post("/api/admin/login/verify")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(verifyRequest)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("loggedIn successfully")))
				.andExpect(jsonPath("$.name", is("Jeshwanth")))
				.andExpect(jsonPath("$.accessToken", notNullValue()))
				.andReturn();

		// Extract access token from response
		String responseBody = mvcResult.getResponse().getContentAsString();
		Map<?, ?> responseMap = objectMapper.readValue(responseBody, Map.class);
		String token = (String) responseMap.get("accessToken");

		// 4. Try adding category without token (should fail with 401)
		CategoryRequest categoryRequest = new CategoryRequest("raw materials");

		mockMvc.perform(post("/api/admin/inventoryCategory/add")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(categoryRequest)))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.statusCode", is(401)))
				.andExpect(jsonPath("$.message", containsString("Access Token is missing")));

		// 5. Add category with valid token (should succeed)
		mockMvc.perform(post("/api/admin/inventoryCategory/add")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(categoryRequest)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("Inventory Category created successfully")));

		// Retrieve category ID from DB to add item
		Long categoryId = categoryRepository.findByName("raw materials")
				.orElseThrow(() -> new AssertionError("Category not found in database"))
				.getId();

		// 6. Add Inventory Item (POST /api/admin/inventoryItem/add)
		ItemRequest itemRequest = new ItemRequest(categoryId, "gas");

		mockMvc.perform(post("/api/admin/inventoryItem/add")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(itemRequest)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("Inventory item created successfully")));

		// 7. Get All Categories and Items (GET /api/admin/inventoryCategory/all)
		mockMvc.perform(get("/api/admin/inventoryCategory/all")
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].name", is("raw materials")))
				.andExpect(jsonPath("$[0].items", hasSize(1)))
				.andExpect(jsonPath("$[0].items[0].name", is("gas")));

		// 8. Add Incoming Inventory (POST /api/admin/Incoming_Inventory/add)
		Long itemId = itemRepository.findByCategoryIdAndName(categoryId, "gas")
				.orElseThrow(() -> new AssertionError("Item not found in database"))
				.getId();

		String incomingDataJson = "{"
				+ "\"is_customDate\":\"True\","
				+ "\"timestamp\":\"2026-08-27T00:00:00\","
				+ "\"Inventory_category_id\":" + categoryId + ","
				+ "\"Inventory_Item_id\":" + itemId + ","
				+ "\"unit_size\":500,"
				+ "\"unit_type\":\"KG\""
				+ "}";

		org.springframework.mock.web.MockMultipartFile incomingDataFile = 
				new org.springframework.mock.web.MockMultipartFile("data", "", "application/json", incomingDataJson.getBytes());
		org.springframework.mock.web.MockMultipartFile imageFile = 
				new org.springframework.mock.web.MockMultipartFile("image", "test.jpg", "image/jpeg", "test image".getBytes());

		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart("/api/admin/Incoming_Inventory/add")
				.file(incomingDataFile)
				.file(imageFile)
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("inventory added successfully")));

		// 9. Add Outgoing Inventory (POST /api/admin/outgoing_Inventory/add)
		String outgoingDataJson = "{"
				+ "\"is_customDate\":\"True\","
				+ "\"timestamp\":\"2026-08-27T00:00:00\","
				+ "\"transaction_type\":\"SOLD\","
				+ "\"Inventory_category_id\":" + categoryId + ","
				+ "\"Inventory_Item_id\":" + itemId + ","
				+ "\"unit_size\":500,"
				+ "\"unit_type\":\"KG\""
				+ "}";

		org.springframework.mock.web.MockMultipartFile outgoingDataFile = 
				new org.springframework.mock.web.MockMultipartFile("data", "", "application/json", outgoingDataJson.getBytes());

		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart("/api/admin/outgoing_Inventory/add")
				.file(outgoingDataFile)
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("sold inventory added successfully")));
	}

	@Test
	void testDeliveryAppEndpoints() throws Exception {
		// 1. Sign up as admin (POST /api/admin/public/signup)
		SignupRequest signupRequest = new SignupRequest("Jeshwanth", "Male", "20/05/2003", "annamalajeshwanth2@gmail.com");
		
		mockMvc.perform(post("/api/admin/public/signup")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(signupRequest)))
				.andExpect(status().isOk());

		// 2. Initiate Login (POST /api/admin/login)
		LoginRequest loginRequest = new LoginRequest("annamalajeshwanth2@gmail.com");

		mockMvc.perform(post("/api/admin/login")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(loginRequest)))
				.andExpect(status().isOk());

		// Retrieve OTP directly from database for verification
		Otp latestOtp = otpRepository.findFirstByTargetValueAndOtpTypeOrderByCreatedAtDesc(
				"annamalajeshwanth2@gmail.com", "EMAIL_LOGIN"
		).orElseThrow(() -> new AssertionError("OTP not generated in database"));

		String code = latestOtp.getOtpCode();

		// 3. Verify OTP (POST /api/admin/login/verify)
		VerifyOtpRequest verifyRequest = new VerifyOtpRequest("annamalajeshwanth2@gmail.com", code);

		MvcResult mvcResult = mockMvc.perform(post("/api/admin/login/verify")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(verifyRequest)))
				.andExpect(status().isOk())
				.andReturn();

		// Extract access token from response
		String responseBody = mvcResult.getResponse().getContentAsString();
		Map<?, ?> responseMap = objectMapper.readValue(responseBody, Map.class);
		String token = (String) responseMap.get("accessToken");

		// 4. Add delivery app (POST /api/admin/deliveryApp/add)
		String addRequestJson = "{\"name\":\"Zomato\",\"Overall_percentage\":25.0}";
		mockMvc.perform(post("/api/admin/deliveryApp/add")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(addRequestJson))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("Delivery partner added successfully")));

		// 5. Verify duplicate check
		mockMvc.perform(post("/api/admin/deliveryApp/add")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(addRequestJson))
				.andExpect(status().isBadRequest());

		// 6. Get all delivery apps (GET /api/admin/deliveryApp)
		mockMvc.perform(get("/api/admin/deliveryApp")
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].name", is("Zomato")))
				.andExpect(jsonPath("$[0].overallPercentage", is(25.0)))
				.andExpect(jsonPath("$[0].overallPercentrage", is(25.0)))
				.andExpect(jsonPath("$[0].commission", is(25.0)));

		// Retrieve DB entry to get actual ID
		com.kitchen.backend.entity.DeliveryApp savedApp = deliveryAppRepository.findByName("Zomato").orElseThrow();

		// 7. Update/Sync delivery apps (PUT /api/admin/deliveryApp)
		String updateRequestJson = "["
				+ "{\"id\":" + savedApp.getId() + ",\"name\":\"Zomato\",\"overallPercentrage\":22.0},"
				+ "{\"name\":\"Swiggy\",\"overallPercentrage\":20.0}"
				+ "]";

		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/admin/deliveryApp")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(updateRequestJson))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("updated succesfully")));

		// Verify GET returns both
		mockMvc.perform(get("/api/admin/deliveryApp")
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(2)))
				.andExpect(jsonPath("$[0].name", is("Zomato")))
				.andExpect(jsonPath("$[0].overallPercentage", is(22.0)))
				.andExpect(jsonPath("$[1].name", is("Swiggy")))
				.andExpect(jsonPath("$[1].overallPercentage", is(20.0)));
	}

	@Test
	void testMenuCategoryAndFoodItemEndpoints() throws Exception {
		// 1. Sign up as admin (POST /api/admin/public/signup)
		SignupRequest signupRequest = new SignupRequest("Jeshwanth", "Male", "20/05/2003", "annamalajeshwanth3@gmail.com");
		
		mockMvc.perform(post("/api/admin/public/signup")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(signupRequest)))
				.andExpect(status().isOk());

		// 2. Initiate Login (POST /api/admin/login)
		LoginRequest loginRequest = new LoginRequest("annamalajeshwanth3@gmail.com");

		mockMvc.perform(post("/api/admin/login")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(loginRequest)))
				.andExpect(status().isOk());

		// Retrieve OTP directly from database
		Otp latestOtp = otpRepository.findFirstByTargetValueAndOtpTypeOrderByCreatedAtDesc(
				"annamalajeshwanth3@gmail.com", "EMAIL_LOGIN"
		).orElseThrow(() -> new AssertionError("OTP not generated in database"));

		String code = latestOtp.getOtpCode();

		// 3. Verify OTP (POST /api/admin/login/verify)
		VerifyOtpRequest verifyRequest = new VerifyOtpRequest("annamalajeshwanth3@gmail.com", code);

		MvcResult mvcResult = mockMvc.perform(post("/api/admin/login/verify")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(verifyRequest)))
				.andExpect(status().isOk())
				.andReturn();

		String responseBody = mvcResult.getResponse().getContentAsString();
		Map<?, ?> responseMap = objectMapper.readValue(responseBody, Map.class);
		String token = (String) responseMap.get("accessToken");

		// 4. Create Menu Category (POST /api/admin/menu/category/add)
		String addCatJson = "{\"name\":\"Burgers\"}";
		mockMvc.perform(post("/api/admin/menu/category/add")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(addCatJson))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("Category Created Succesfully")));

		// 5. Get all menu categories (GET /api/admin/menu/category/all)
		mockMvc.perform(get("/api/admin/menu/category/all")
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].name", is("Burgers")));

		Long categoryId = foodCategoryRepository.findByName("Burgers").orElseThrow().getId();

		// 6. Rename menu category (PUT /api/admin/menu/category/{id})
		String renameCatJson = "{\"name\":\"Gourmet Burgers\"}";
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/admin/menu/category/" + categoryId)
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(renameCatJson))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("Category renamed successfully")));

		// 7. Create an inventory item to link
		com.kitchen.backend.entity.InventoryCategory invCat = categoryRepository.save(
				com.kitchen.backend.entity.InventoryCategory.builder().name("Raw Ingredients").build()
		);
		com.kitchen.backend.entity.InventoryItem invItem = itemRepository.save(
				com.kitchen.backend.entity.InventoryItem.builder().category(invCat).name("Cheese").build()
		);

		// 8. Create Food Item with single item & linked ingredients & markups (POST /api/admin/menu/item/add)
		String foodItemJson = "{"
				+ "\"name\":\"Classic Cheese Burger\","
				+ "\"description\":\"Juicy beef patty with aged cheddar cheese.\","
				+ "\"foodType\":\"veg\","
				+ "\"categoryIds\":[" + categoryId + "],"
				+ "\"imageUrl\":\"http://example.com/burger.jpg\","
				+ "\"isVariant\":false,"
				+ "\"linkedIngredients\":[{"
				+ "  \"inventoryItemId\":" + invItem.getId() + ","
				+ "  \"unitSize\":0.1,"
				+ "  \"unitType\":\"Kg\","
				+ "  \"amount\":15.0"
				+ "}],"
				+ "\"conditions\":[{"
				+ "  \"name\":\"Electricity\","
				+ "  \"percentage\":10.0"
				+ "}],"
				+ "\"competitorPrices\":[{"
				+ "  \"deliveryApp\":\"Zomato\","
				+ "  \"restaurantName\":\"Burger King\","
				+ "  \"price\":180.0"
				+ "}]"
				+ "}";

		mockMvc.perform(post("/api/admin/menu/item/add")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(foodItemJson))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("Food item created successfully")));

		// 9. Fetch all food items (GET /api/admin/menu/item/all)
		mockMvc.perform(get("/api/admin/menu/item/all")
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].name", is("Classic Cheese Burger")))
				.andExpect(jsonPath("$[0].foodType", is("veg")))
				.andExpect(jsonPath("$[0].categoryIds[0]", is(categoryId.intValue())))
				.andExpect(jsonPath("$[0].linkedIngredients", hasSize(1)))
				.andExpect(jsonPath("$[0].conditions", hasSize(1)))
				.andExpect(jsonPath("$[0].competitorPrices", hasSize(1)))
				.andExpect(jsonPath("$[0].competitorPrices[0].deliveryApp", is("Zomato")))
				.andExpect(jsonPath("$[0].competitorPrices[0].restaurantName", is("Burger King")))
				.andExpect(jsonPath("$[0].competitorPrices[0].price", is(180.0)));

		Long foodItemId = foodItemRepository.findByName("Classic Cheese Burger").orElseThrow().getId();

		// 10. Delete Food Item (DELETE /api/admin/menu/item/{id})
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/admin/menu/item/" + foodItemId)
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("Food item deleted successfully")));

		// 11. Delete Category (DELETE /api/admin/menu/category/{id})
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/admin/menu/category/" + categoryId)
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.statusCode", is(200)))
				.andExpect(jsonPath("$.message", is("Category deleted successfully")));
	}
}
