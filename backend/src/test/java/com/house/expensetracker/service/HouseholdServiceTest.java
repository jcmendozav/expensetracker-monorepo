package com.house.expensetracker.service;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import org.mockito.Mock;
import static org.mockito.Mockito.verify;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import com.google.api.core.ApiFutures;
import com.google.cloud.Timestamp;
import com.google.cloud.firestore.CollectionReference;
import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.Query;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.google.cloud.firestore.QuerySnapshot;
import com.google.cloud.firestore.SetOptions;
import com.house.expensetracker.dto.HouseholdDto;
import com.house.expensetracker.exception.BadRequestException;
import com.house.expensetracker.exception.ForbiddenException;
import com.house.expensetracker.model.Household;
import com.house.expensetracker.model.HouseholdMember;

@ExtendWith(MockitoExtension.class)
class HouseholdServiceTest {

    @Mock
    private Firestore firestore;

    private HouseholdService householdService;

    @BeforeEach
    void setUp() {
        householdService = new HouseholdService(firestore);
    }

    @Test
    @DisplayName("assertMembership passes when caller is in memberIds")
    void assertMembership_authorizedMember_passes() {
        Household household = Household.builder()
                .id("hh_1")
                .memberIds(List.of("user_1", "user_2"))
                .build();

        householdService.assertMembership(household, "user_1");
        householdService.assertMembership(household, "user_2");
    }

    @Test
    @DisplayName("assertMembership throws ForbiddenException when caller is not in memberIds")
    void assertMembership_unauthorizedMember_throwsForbidden() {
        Household household = Household.builder()
                .id("hh_1")
                .memberIds(List.of("user_1"))
                .build();

        assertThatThrownBy(() -> householdService.assertMembership(household, "intruder"))
                .isInstanceOf(ForbiddenException.class)
                .hasMessageContaining("not an authorized member");
    }

    @Test
    @DisplayName("toDto properly maps Household and members")
    void toDto_mapsAllFieldsCorrectly() {
        Household household = Household.builder()
                .id("hh_123")
                .name("Mendoza Family")
                .status("ACTIVE")
                .baseCurrencies(List.of("PEN", "USD"))
                .balancesByCurrency(Map.of("PEN", 10000L, "USD", 5000L))
                .ownerId("user_1")
                .memberIds(List.of("user_1"))
                .members(Map.of("user_1", HouseholdMember.builder()
                        .userId("user_1")
                        .role("PRIMARY_OWNER")
                        .displayName("Carlos")
                        .email("carlos@example.com")
                        .status("ACTIVE")
                        .build()))
                .createdAt(Timestamp.now())
                .updatedAt(Timestamp.now())
                .build();

        HouseholdDto dto = householdService.toDto(household);

        assertThat(dto).isNotNull();
        assertThat(dto.getId()).isEqualTo("hh_123");
        assertThat(dto.getName()).isEqualTo("Mendoza Family");
        assertThat(dto.getStatus()).isEqualTo("ACTIVE");
        assertThat(dto.getBaseCurrencies()).containsExactly("PEN", "USD");
        assertThat(dto.getBalancesByCurrency()).containsEntry("PEN", 10000L).containsEntry("USD", 5000L);
        assertThat(dto.getMembers()).containsKey("user_1");
        assertThat(dto.getMembers().get("user_1").getRole()).isEqualTo("PRIMARY_OWNER");
    }

    @Test
    @DisplayName("getCurrentHousehold throws BadRequestException when UID is null or empty")
    void getCurrentHousehold_invalidUid_throwsBadRequest() {
        assertThatThrownBy(() -> householdService.getCurrentHousehold(null))
                .isInstanceOf(BadRequestException.class);

        assertThatThrownBy(() -> householdService.getCurrentHousehold("   "))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @MockitoSettings(strictness = Strictness.LENIENT)
    @DisplayName("listHouseholds excludes archived and orders by updatedAt descending")
    void listHouseholds_filtersArchivedAndSortsDescending() {
        CollectionReference hhCollection = org.mockito.Mockito.mock(CollectionReference.class);
        Query query = org.mockito.Mockito.mock(Query.class);
        QuerySnapshot snapshot = org.mockito.Mockito.mock(QuerySnapshot.class);

        QueryDocumentSnapshot older = org.mockito.Mockito.mock(QueryDocumentSnapshot.class);
        given(older.exists()).willReturn(true);
        given(older.getId()).willReturn("hh_old");
        given(older.getString("name")).willReturn("Old Household");
        given(older.getString("status")).willReturn("ACTIVE");
        given(older.getTimestamp("updatedAt")).willReturn(Timestamp.ofTimeSecondsAndNanos(100, 0));

        QueryDocumentSnapshot newer = org.mockito.Mockito.mock(QueryDocumentSnapshot.class);
        given(newer.exists()).willReturn(true);
        given(newer.getId()).willReturn("hh_new");
        given(newer.getString("name")).willReturn("New Household");
        given(newer.getString("status")).willReturn("ACTIVE");
        given(newer.getTimestamp("updatedAt")).willReturn(Timestamp.ofTimeSecondsAndNanos(200, 0));

        QueryDocumentSnapshot archived = org.mockito.Mockito.mock(QueryDocumentSnapshot.class);
        given(archived.exists()).willReturn(true);
        given(archived.getString("status")).willReturn("ARCHIVED");

        given(firestore.collection(HouseholdService.COLLECTION_NAME)).willReturn(hhCollection);
        given(hhCollection.whereArrayContains("memberIds", "user_1")).willReturn(query);
        given(query.get()).willReturn(ApiFutures.immediateFuture(snapshot));
        given(snapshot.getDocuments()).willReturn(List.of(older, archived, newer));

        List<HouseholdDto> result = householdService.listHouseholds("user_1");

        assertThat(result).extracting(HouseholdDto::getId).containsExactly("hh_new", "hh_old");
    }

    @Test
    @MockitoSettings(strictness = Strictness.LENIENT)
    @DisplayName("setActiveHousehold verifies membership and persists preference")
    void setActiveHousehold_member_persistsPreference() {
        CollectionReference hhCollection = org.mockito.Mockito.mock(CollectionReference.class);
        DocumentReference hhDocRef = org.mockito.Mockito.mock(DocumentReference.class);
        DocumentSnapshot hhSnap = org.mockito.Mockito.mock(DocumentSnapshot.class);
        CollectionReference usersCollection = org.mockito.Mockito.mock(CollectionReference.class);
        DocumentReference userDocRef = org.mockito.Mockito.mock(DocumentReference.class);

        given(firestore.collection(HouseholdService.COLLECTION_NAME)).willReturn(hhCollection);
        given(hhCollection.document("hh_shared")).willReturn(hhDocRef);
        given(hhDocRef.get()).willReturn(ApiFutures.immediateFuture(hhSnap));
        given(hhSnap.exists()).willReturn(true);
        given(hhSnap.getId()).willReturn("hh_shared");
        given(hhSnap.getString("name")).willReturn("Shared Family");
        given(hhSnap.getString("status")).willReturn("ACTIVE");
        given(hhSnap.get("memberIds")).willReturn(List.of("user_1", "user_2"));

        given(firestore.collection(HouseholdService.USERS_COLLECTION)).willReturn(usersCollection);
        given(usersCollection.document("user_2")).willReturn(userDocRef);
        given(userDocRef.set(anyMap(), eq(SetOptions.merge()))).willReturn(ApiFutures.immediateFuture(null));

        HouseholdDto dto = householdService.setActiveHousehold("hh_shared", "user_2");

        assertThat(dto.getId()).isEqualTo("hh_shared");
        verify(userDocRef).set(anyMap(), eq(SetOptions.merge()));
    }

    @Test
    @MockitoSettings(strictness = Strictness.LENIENT)
    @DisplayName("setActiveHousehold throws ForbiddenException for non-member")
    void setActiveHousehold_nonMember_throwsForbidden() {
        CollectionReference hhCollection = org.mockito.Mockito.mock(CollectionReference.class);
        DocumentReference hhDocRef = org.mockito.Mockito.mock(DocumentReference.class);
        DocumentSnapshot hhSnap = org.mockito.Mockito.mock(DocumentSnapshot.class);

        given(firestore.collection(HouseholdService.COLLECTION_NAME)).willReturn(hhCollection);
        given(hhCollection.document("hh_private")).willReturn(hhDocRef);
        given(hhDocRef.get()).willReturn(ApiFutures.immediateFuture(hhSnap));
        given(hhSnap.exists()).willReturn(true);
        given(hhSnap.get("memberIds")).willReturn(List.of("user_1"));

        assertThatThrownBy(() -> householdService.setActiveHousehold("hh_private", "intruder"))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    @MockitoSettings(strictness = Strictness.LENIENT)
    @DisplayName("getCurrentHousehold returns preferred household from users collection")
    void getCurrentHousehold_usesPreferredHousehold() {
        CollectionReference usersCollection = org.mockito.Mockito.mock(CollectionReference.class);
        DocumentReference userDocRef = org.mockito.Mockito.mock(DocumentReference.class);
        DocumentSnapshot userSnap = org.mockito.Mockito.mock(DocumentSnapshot.class);
        CollectionReference hhCollection = org.mockito.Mockito.mock(CollectionReference.class);
        DocumentReference hhDocRef = org.mockito.Mockito.mock(DocumentReference.class);
        DocumentSnapshot hhSnap = org.mockito.Mockito.mock(DocumentSnapshot.class);

        given(firestore.collection(HouseholdService.USERS_COLLECTION)).willReturn(usersCollection);
        given(usersCollection.document("user_2")).willReturn(userDocRef);
        given(userDocRef.get()).willReturn(ApiFutures.immediateFuture(userSnap));
        given(userSnap.exists()).willReturn(true);
        given(userSnap.getString("activeHouseholdId")).willReturn("hh_shared");

        given(firestore.collection(HouseholdService.COLLECTION_NAME)).willReturn(hhCollection);
        given(hhCollection.document("hh_shared")).willReturn(hhDocRef);
        given(hhDocRef.get()).willReturn(ApiFutures.immediateFuture(hhSnap));
        given(hhSnap.exists()).willReturn(true);
        given(hhSnap.getId()).willReturn("hh_shared");
        given(hhSnap.getString("name")).willReturn("Shared Family");
        given(hhSnap.getString("status")).willReturn("ACTIVE");
        given(hhSnap.get("memberIds")).willReturn(List.of("user_1", "user_2"));

        HouseholdDto current = householdService.getCurrentHousehold("user_2");

        assertThat(current.getId()).isEqualTo("hh_shared");
        verify(hhCollection, org.mockito.Mockito.never()).whereArrayContains(org.mockito.ArgumentMatchers.anyString(), any());
    }
}

