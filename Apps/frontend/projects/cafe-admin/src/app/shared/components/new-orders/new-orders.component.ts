import { BooleanInput } from '@angular/cdk/coercion';
import { DatePipe } from '@angular/common';
import { NgbModal, NgbModalModule } from '@ng-bootstrap/ng-bootstrap';
import { ToastService } from '../../../../../../shared-lib/src/lib/services/toast.service';
import { takeUntil, take } from 'rxjs/operators';
import {
  Component,
  computed,
  inject,
  input,
  signal,
  model,
  effect,
  untracked,
  OnInit,
  OnDestroy,
  DestroyRef,
  viewChild,
  TemplateRef,
  ChangeDetectionStrategy,
} from '@angular/core';
import {
  Order,
  CafeOrderDetails,
  IPageable,
  PaginatedPayload,
  NewOrderAlertEventPayload,
  newOrderAlertRoom,
  OrderUpdatedEventPayload,
  orderUpdatedRoom,
} from 'sbc-cafe-shared-module';
import { OrderService } from '../../../../../../shared-lib/src/lib/services/order.service';
import {
  environment,
  FormatPhoneNumberPipe,
  PaginatedComponent,
} from 'shared-lib';
import { Observable, Subject } from 'rxjs';
import { NgbTooltipModule } from '@ng-bootstrap/ng-bootstrap';
import { RealtimeService } from '../../../../../../shared-lib/src/public-api';
import { CountTimerComponent } from '../count-timer/count-timer.component';
import { UserService } from '../../../../../../shared-lib/src/lib/services/user.service';
import { ModalComponent } from '../modal/modal.component';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-new-orders',
  imports: [
    NgbTooltipModule,
    NgbModalModule,
    DatePipe,
    FormatPhoneNumberPipe,
    ModalComponent,
    PaginatedComponent,
    CountTimerComponent,
  ],
  templateUrl: './new-orders.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './new-orders.component.scss',
})
export class NewOrdersComponent implements OnInit, OnDestroy {
  public readonly showItems = input<BooleanInput>(false);
  public readonly showTimer = input<BooleanInput>(false);

  private readonly completeOrderConfirmationRef = viewChild<
    TemplateRef<{ orderDetails: CafeOrderDetails }>
  >('completeOrderConfirmationTemplate');

  private readonly cancelOrderConfirmationRef = viewChild<
    TemplateRef<{ selectedOrderCsid: string }>
  >('cancelOrderConfirmationTemplate');

  protected readonly displayItems = computed(() => Boolean(this.showItems()));
  protected readonly displayTimer = computed(() => Boolean(this.showTimer()));
  protected readonly currentPage = model<number>(1);
  protected readonly loadingOrderDetails = signal<boolean>(false);
  protected readonly orders = signal<Order[]>([]);
  protected readonly selectedOrderCsid = signal<string | null>(null);
  protected readonly orderDetails = signal<CafeOrderDetails[]>([]);
  protected readonly selectedOrderdetails = signal<CafeOrderDetails | null>(
    null,
  );
  protected readonly pageable = signal<IPageable>({
    pageSize: environment.paginatedDefaultPagesize,
    pageNumber: 1,
  });

  private readonly orderService = inject(OrderService);
  private readonly toastService = inject(ToastService);
  private readonly modalService = inject(NgbModal);
  private readonly realtimeService = inject(RealtimeService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly userService = inject(UserService);
  private readonly authService = inject(AuthService);
  private readonly destroy$ = new Subject<void>();

  public constructor() {
    effect(() => {
      const page = this.currentPage();
      this.displayItems();

      if (page) {
        this.pageable.update((prev) => ({
          ...prev,
          pageNumber: page,
        }));

        untracked(() => this.fetchOrders());
      }
    });
  }

  ngOnInit(): void {
    this.authService.isLoggedIn$
      .pipe(takeUntil(this.destroy$))
      .subscribe((isLoggedIn) => {
        if (isLoggedIn) {
          this.setupRealtimeListeners();
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupRealtimeListeners(): void {
    this.realtimeService.onReady(() => {
      this.realtimeService.joinNewOrderAlert();
      this.realtimeService
        .registerEventListener<NewOrderAlertEventPayload>(
          newOrderAlertRoom(),
          (): void => {
            this.fetchOrders();
          },
        )
        .takeUntilDestroyRef(this.destroyRef);

      this.realtimeService.joinOrderUpdated();
      this.realtimeService
        .registerEventListener<OrderUpdatedEventPayload>(
          orderUpdatedRoom(),
          (): void => {
            this.fetchOrders();
          },
        )
        .takeUntilDestroyRef(this.destroyRef);
    });
  }

  protected completeOrder(csid: string): void {
    if (!this.userService.hasPermission('ORDER_COMPLETE')) {
      this.toastService.showError(
        'You do not have permission to complete orders',
      );

      return;
    }

    this.orderService
      .completeOrder(csid)
      .pipe(take(1))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.fetchOrders();
          }
        },
        error: (err) => {
          this.toastService.showError('Failed to complete order');
          console.error('Failed to complete order', err);
        },
      });
  }

  protected cancelOrder(csid: string): void {
    if (!this.userService.hasPermission('ORDER_CANCEL')) {
      this.toastService.showError(
        'You do not have permission to cancel orders',
      );
      return;
    }

    this.orderService
      .cancelOrder(csid)
      .pipe(take(1))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.fetchOrders();
          }
        },
        error: (err) => {
          this.toastService.showError('Failed to cancel order');
          console.error('Failed to cancel order', err);
        },
      });
  }

  protected openCancelOrderModal(csid: string): void {
    this.selectedOrderCsid.set(csid);
    const modalRef = this.modalService.open(this.cancelOrderConfirmationRef());
  }

  protected openCompleteOrderModal(csid: string): void {
    if (this.displayItems()) {
      this.selectedOrderdetails.set(
        this.orderDetails().find((order) => order.order.csid === csid)!,
      );
      this.modalService.open(this.completeOrderConfirmationRef(), {
        size: 'lg',
      });

      return;
    }

    this.loadingOrderDetails.set(true);

    this.orderService
      .getOrder(csid)
      .pipe(take(1))
      .subscribe({
        next: (response) => {
          const modalRef = this.modalService.open(
            this.completeOrderConfirmationRef(),
          );
          modalRef.componentInstance.orderDetails = response;
          this.loadingOrderDetails.set(false);
        },
        error: (err) => {
          this.toastService.showError('Failed to fetch order details');
          console.error('Failed to fetch order details', err);
          this.loadingOrderDetails.set(false);
        },
      });
  }

  private fetchOrders(): void {
    const observable$: Observable<PaginatedPayload<Order | CafeOrderDetails>> =
      this.displayItems()
        ? this.orderService.getOpenOrderDetails(this.pageable())
        : this.orderService.getOpenOrders(this.pageable());

    observable$.pipe(take(1)).subscribe({
      next: (response) => {
        if (this.displayItems()) {
          this.orderDetails.set(response.data as CafeOrderDetails[]);
        } else {
          this.orders.set(response.data as Order[]);
        }
        this.pageable.set(response.metadata);
      },
      error: (err) => {
        console.error('Failed to fetch orders', err);
      },
    });
  }
}
